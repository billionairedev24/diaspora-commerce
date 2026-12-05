#!/usr/bin/env python3
"""Copy v1 orders (with their shipments, lines, payment and refunds) into v2's orders and payments, after the users import.

Every v1 id is kept (order, shipment = v1 sub-order, line, payment, refund), so a re-run inserts nothing twice and v1 and v2
rows can be read side by side. Customers keep their Keycloak id, which is already their v2 identity, so orders find their
owner with no translation. Uses the `psql` CLI, no Python DB driver (docs/runbooks/v1-to-v2-migration.md, Part 4).

  v1_orders_to_v2.py stores  --v1 "$V1_DB_URL" [--seller "$SELLER_DB_URL"]   # v1 stores + a sellers.json to fill in
  v1_orders_to_v2.py report  --v1 ... --orders ... --payments ... --identity ... --sellers sellers.json
  v1_orders_to_v2.py sql     (same) > orders.sql                              # read it
  v1_orders_to_v2.py apply   (same)
  v1_orders_to_v2.py verify  (same)                                          # read back, money to the cent
  v1_orders_to_v2.py undo    (same)                                          # remove what this import wrote (by v1 ids)

  sellers.json   {"<v1 store id>": {"orgId": "org_...", "name": "Manupa Stores", "fulfilment": "SELLER_FULFILLED"}}
                 fulfilment SELLER_FULFILLED (default) or RETAIL_1P (v1's house store: AfroTransact's own stock);
                 optional "ship": the v2 delivery method of v1 "ship" orders (SELLER_SHIPS for a seller, AFROTRANSACT_DELIVERY
                 for retail by default). Pickup orders are PICKUP at "pickupLocationId", the v2 pickup point standing for
                 v1's (carrier-gateway /v1/pickup-locations; create it in v2 by hand when it is missing). The organisation
                 must exist in v2 (set up by hand).

What moves: orders that were paid (a succeeded or authorised v1 payment) by a customer the users import brought across, of a
mapped store. Each order keeps its frozen delivery address, totals and v1 number (v1's long ORD-<timestamp>-<hex> numbers
lose the ORD- prefix to fit v2's 20 characters). Lines keep v1's snapshot (title, image, price), which is what renders a
past order with no live product behind it; the variant becomes LEGACY-<v1 variant id>. v2 requires an order's tax and
discount to be the sum of its lines' (Order: "order totals must equal the sum of its shipments"), and v1 kept them per
order, so v1's exact totals are split over the lines in proportion to their value, the last cents placed so the parts add
up exactly: nothing is recalculated, the order still shows what v1 charged. A v1 per-shipment discount stays on that
shipment's lines. Pickup orders need the v2 pickup point (pickupLocationId in sellers.json). The order's status is derived
from its shipments as v2 does. Payments come across captured (or authorised, listed as open) with their refunds; failed attempts
and abandoned checkouts are counted, not copied. Anything that cannot move is skipped with its reason, never guessed.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from dataclasses import dataclass, field

SHIPMENT_STATUS = {  # v1 fulfillment_status -> v2 ShipmentStatus ("picked_up" depends on the delivery method)
    "pending": "PLACED", "awaiting_payment": "PLACED", "placed": "PLACED",
    "confirmed": "CONFIRMED", "paid": "CONFIRMED", "accepted": "CONFIRMED",
    "processing": "PACKED", "packed": "PACKED",
    "ready_for_pickup": "READY", "ready": "READY",
    "dispatched": "IN_TRANSIT", "shipped": "IN_TRANSIT", "in_transit": "IN_TRANSIT",
    "out_for_delivery": "OUT_FOR_DELIVERY",
    "delivered": "DELIVERED", "completed": "DELIVERED",
    "delivery_exception": "DELIVERY_FAILED", "exception": "DELIVERY_FAILED", "failed": "DELIVERY_FAILED",
    "cancelled": "CANCELLED", "canceled": "CANCELLED",
    "returned": "RETURNED",
}
FINAL = {"DELIVERED", "RETURNED", "CANCELLED"}
NOT_MOVED = {"PLACED", "CONFIRMED"}
REFUND_STATUS = {"succeeded": "SUCCEEDED", "pending": "PENDING", "processing": "PENDING", "failed": "FAILED", "canceled": "FAILED"}
FULFILMENT = {"SELLER_FULFILLED", "RETAIL_1P"}
DELIVERY = {"CARRIER", "AFROTRANSACT_DELIVERY", "SELLER_SHIPS", "SELLER_SELF_SHIPS", "PICKUP"}
NUMBER_MAX = 20

EXPORT_SQL = """
select coalesce(json_agg(row_to_json(t) order by t.created_at), '[]'::json) from (
  select o.id, o.buyer_id, o.order_number, o.status, o.subtotal_cents, o.tax_cents, o.shipping_cost_cents, o.total_cents,
         o.currency, o.discount_cents, o.shipping_discount_cents, o.store_credit_applied_cents, o.guest_email,
         o.recipient_name, o.ship_line1, o.ship_line2, o.ship_city, o.ship_state_region, o.ship_postal_code,
         o.ship_country_code, o.ship_phone, o.placed_at, o.created_at, o.updated_at,
         (select coalesce(json_agg(row_to_json(s) order by s.created_at, s.id), '[]'::json) from (
            select so.id, so.store_id, so.subtotal_cents, so.shipping_cost_cents, so.discount_cents, so.fulfillment_status,
                   case when so.pickup_location_json ~ '^\\s*\\{' then so.pickup_location_json::json end as pickup_location,
                   so.fulfillment_status_before_hold, so.delivery_method, so.tracking_number, so.tracking_updated_at,
                   so.delivered_at, so.created_at,
                   (select coalesce(json_agg(row_to_json(i) order by i.id), '[]'::json) from (
                      select it.id, it.variant_id, it.product_id, it.product_title, it.variant_name, it.image_url,
                             it.quantity, it.unit_price_cents
                      from orders.order_items it where it.sub_order_id = so.id) i) as items
            from orders.sub_orders so where so.order_id = o.id) s) as shipments,
         (select coalesce(json_agg(row_to_json(p) order by p.created_at, p.id), '[]'::json) from (
            select pa.id, pa.provider_payment_id, pa.status, pa.amount_cents, pa.currency, pa.created_at, pa.completed_at,
                   (select coalesce(json_agg(row_to_json(r) order by r.created_at, r.id), '[]'::json) from (
                      select rf.id, rf.amount_cents, rf.currency, rf.stripe_refund_id, rf.status, rf.reason, rf.created_at,
                             rf.succeeded_at
                      from payment.refunds rf where rf.payment_id = pa.id) r) as refunds
            from payment.payments pa where pa.order_id = o.id) p) as payments
  from orders.orders o
) t
"""


@dataclass
class Line:
    id: str
    shipment_id: str
    line_no: int
    variant_atin: str
    title: str
    image_url: str | None
    quantity: int
    unit_price_minor: int
    seller_org_id: str
    seller_name: str
    tax_minor: int = 0
    discount_minor: int = 0


@dataclass
class Shipment:
    id: str
    seq: int
    seller_org_id: str
    seller_name: str
    fulfilment_type: str
    delivery_method: str
    status: str
    shipping_minor: int
    tracking_number: str | None
    delivered_at: str | None
    status_changed_at: str
    created_at: str
    pickup_location_id: str | None = None


@dataclass
class Refund:
    id: str
    stripe_refund_id: str
    amount_minor: int
    status: str
    reason: str | None
    created_at: str
    settled_at: str | None


@dataclass
class Payment:
    id: str
    intent: str | None
    status: str
    amount_minor: int
    captured_minor: int
    refunded_minor: int
    credit_minor: int
    created_at: str
    authorized_at: str | None
    refunds: list[Refund] = field(default_factory=list)


@dataclass
class Order:
    id: str
    number: str
    v1_number: str
    customer_id: str
    currency: str
    status: str
    items_minor: int
    shipping_minor: int
    tax_minor: int
    discount_minor: int
    total_minor: int
    ship_to: dict
    placed_at: str
    created_at: str
    updated_at: str
    shipments: list[Shipment]
    lines: list[Line]
    payment: Payment | None
    notes: list[str] = field(default_factory=list)


@dataclass
class Skipped:
    id: str
    number: str
    reason: str


def split(total: int, weights: list[int]) -> list[int]:
    """total over weights in proportion, each part whole cents, the remainder to the largest fractions: sums to total."""
    if not weights:
        return []
    base = sum(weights)
    if base <= 0:
        return [total] + [0] * (len(weights) - 1)
    exact = [total * w / base for w in weights]
    parts = [int(e) for e in exact]
    for i in sorted(range(len(weights)), key=lambda i: exact[i] - parts[i], reverse=True)[:total - sum(parts)]:
        parts[i] += 1
    return parts


def v2_number(v1: str) -> str | None:
    n = (v1 or "").strip()
    if len(n) > NUMBER_MAX and n.startswith("ORD-"):
        n = n[4:]
    return n if 0 < len(n) <= NUMBER_MAX else None


def shipment_status(s: dict) -> str | None:
    raw = (s.get("fulfillment_status") or "").strip().lower()
    if raw in ("on_hold", "held") and s.get("fulfillment_status_before_hold"):
        raw = s["fulfillment_status_before_hold"].strip().lower()
    pickup = (s.get("delivery_method") or "").lower() == "pickup"
    if raw == "picked_up":
        return "DELIVERED" if pickup else "PICKED_UP"  # a customer collecting a pickup order is its delivery
    if raw in ("refunded", "partially_refunded"):  # a money state: the parcel either arrived or never left
        return "DELIVERED" if s.get("delivered_at") else ("CANCELLED" if raw == "refunded" else None)
    return SHIPMENT_STATUS.get(raw)


def order_status(shipments: list[Shipment]) -> str:
    """As v2 derives it: every shipment cancelled = CANCELLED, every one final = COMPLETED, none moved = PLACED."""
    states = {s.status for s in shipments}
    if states == {"CANCELLED"}:
        return "CANCELLED"
    if states <= FINAL:
        return "COMPLETED"
    if states <= NOT_MOVED | {"CANCELLED"}:
        return "PLACED"
    return "IN_PROGRESS"


def pick_payment(payments: list[dict]) -> dict | None:
    """The payment that paid the order: the latest succeeded one, else the latest authorised one."""
    for wanted in ("succeeded", "authorized", "requires_capture"):
        found = [p for p in payments if (p.get("status") or "").lower() == wanted]
        if found:
            return found[-1]
    return None


def convert(row: dict, sellers: dict, customers: set[str], taken_numbers: set[str]) -> Order | Skipped:
    oid, v1_number = row["id"], row.get("order_number") or ""
    skip = lambda why: Skipped(oid, v1_number, why)  # noqa: E731
    if not row.get("buyer_id"):
        return skip("guest order (%s): v2 orders need a customer account" % ("email on file" if row.get("guest_email") else "no email"))
    customer = str(row["buyer_id"])
    paid = pick_payment(row.get("payments") or [])
    if paid is None:
        return skip("never paid (v1 status %s): an abandoned checkout, not an order" % row.get("status"))
    if customer not in customers:
        return skip("customer %s is not in v2 (not imported by the users import)" % customer)
    number = v2_number(v1_number)
    if number is None:
        return skip("number %r does not fit v2's %d characters" % (v1_number, NUMBER_MAX))
    if number in taken_numbers:
        return skip("number %s is already used by another v2 order" % number)
    items = int(row.get("subtotal_cents") or 0)
    shipping = int(row.get("shipping_cost_cents") or 0)
    tax = int(row.get("tax_cents") or 0)
    discount = int(row.get("discount_cents") or 0) + int(row.get("shipping_discount_cents") or 0)
    total = int(row.get("total_cents") or 0)
    if total != items + shipping + tax - discount:
        return skip("totals do not add up (%d + %d + %d - %d != %d): read it by hand" % (items, shipping, tax, discount, total))
    shipments: list[Shipment] = []
    lines: list[Line] = []
    for seq, s in enumerate(row.get("shipments") or [], start=1):
        seller = sellers.get(str(s.get("store_id")))
        if not seller or not seller.get("orgId"):
            return skip("v1 store %s has no v2 organisation in sellers.json" % s.get("store_id"))
        status = shipment_status(s)
        if status is None:
            return skip("shipment %s: v1 status %r has no v2 equivalent" % (s["id"], s.get("fulfillment_status")))
        fulfilment = seller.get("fulfilment", "SELLER_FULFILLED")
        pickup = (s.get("delivery_method") or "").lower() == "pickup"
        method = "PICKUP" if pickup else seller.get("ship") or ("AFROTRANSACT_DELIVERY" if fulfilment == "RETAIL_1P" else "SELLER_SHIPS")
        if fulfilment not in FULFILMENT or method not in DELIVERY:
            return skip("sellers.json for store %s: fulfilment %r / ship %r is not a v2 value" % (s.get("store_id"), fulfilment, method))
        name = seller.get("name") or seller["orgId"]
        pickup_point = None
        if pickup:
            pickup_point = seller.get("pickupLocationId")
            if not pickup_point:
                where = s.get("pickup_location") or {}
                return skip("pickup order: set pickupLocationId for store %s in sellers.json (the v2 pickup point for v1's %s)"
                            % (s.get("store_id"), ", ".join(x for x in (where.get("name"), where.get("line1"), where.get("city")) if x) or "pickup point"))
        shipments.append(Shipment(pickup_location_id=pickup_point,
            id=s["id"], seq=seq, seller_org_id=seller["orgId"], seller_name=name[:200], fulfilment_type=fulfilment,
            delivery_method=method, status=status, shipping_minor=max(0, int(s.get("shipping_cost_cents") or 0)),
            tracking_number=(s.get("tracking_number") or None) and s["tracking_number"][:80], delivered_at=s.get("delivered_at"),
            status_changed_at=s.get("delivered_at") or s.get("tracking_updated_at") or s.get("created_at") or row["created_at"],
            created_at=s.get("created_at") or row["created_at"]))
        for it in s.get("items") or []:
            qty, price = int(it.get("quantity") or 0), int(it.get("unit_price_cents") or 0)
            if qty <= 0 or price < 0:
                return skip("line %s: quantity %s / price %s cannot move" % (it["id"], qty, price))
            title = (it.get("product_title") or "Item").strip()
            variant = (it.get("variant_name") or "").strip()
            if variant and variant.lower() not in ("default", "default title", title.lower()):
                title = "%s, %s" % (title, variant)
            lines.append(Line(id=it["id"], shipment_id=s["id"], line_no=len(lines) + 1,
                              variant_atin="LEGACY-%s" % (it.get("variant_id") or it["id"]), title=title[:300],
                              image_url=(it.get("image_url") or None) and it["image_url"][:1000], quantity=qty,
                              unit_price_minor=price, seller_org_id=seller["orgId"], seller_name=name[:200]))
    if not shipments or not lines:
        return skip("no shipment or line in v1")
    if sum(s.shipping_minor for s in shipments) != shipping:
        return skip("shipping %d is not the sum of its shipments' %d: read it by hand" % (shipping, sum(s.shipping_minor for s in shipments)))
    # v2 keeps tax and discount on the lines (the order is their sum); v1 kept them per order and per shipment.
    values = [ln.quantity * ln.unit_price_minor for ln in lines]
    for ln, t in zip(lines, split(tax, values)):
        ln.tax_minor = t
    order_discount = int(row.get("discount_cents") or 0)
    per_shipment = {s["id"]: int(s.get("discount_cents") or 0) for s in row.get("shipments") or []}
    if order_discount and sum(per_shipment.values()) == order_discount:
        for sid, d in per_shipment.items():
            idx = [i for i, ln in enumerate(lines) if ln.shipment_id == sid]
            for i, part in zip(idx, split(d, [values[i] for i in idx])):
                lines[i].discount_minor += part
    else:
        for ln, part in zip(lines, split(order_discount, values)):
            ln.discount_minor += part
    for ln, part in zip(lines, split(int(row.get("shipping_discount_cents") or 0), values)):
        ln.discount_minor += part
    card = int(paid.get("amount_cents") or 0)
    credit = int(row.get("store_credit_applied_cents") or 0)
    # v2 keeps the whole order on the payment (amount) and the part paid with credit beside it; the card paid the rest.
    if card + credit != total:
        return skip("payment %d + store credit %d != order total %d: read it by hand" % (card, credit, total))
    if card <= 0:
        return skip("paid entirely with store credit (%d): no card payment to carry, read it by hand" % credit)
    amount = total
    captured = amount if (paid.get("status") or "").lower() == "succeeded" else 0
    refunds: list[Refund] = []
    notes: list[str] = []
    for r in paid.get("refunds") or []:
        st = REFUND_STATUS.get((r.get("status") or "").lower())
        if not r.get("stripe_refund_id") or st is None or int(r.get("amount_cents") or 0) <= 0:
            notes.append("refund %s not copied (no Stripe refund id, status %r or amount %s)" % (r["id"], r.get("status"), r.get("amount_cents")))
            continue
        refunds.append(Refund(id=r["id"], stripe_refund_id=r["stripe_refund_id"][:80], amount_minor=int(r["amount_cents"]),
                              status=st, reason=r.get("reason"), created_at=r["created_at"], settled_at=r.get("succeeded_at")))
    refunded = sum(r.amount_minor for r in refunds if r.status == "SUCCEEDED")
    if refunded > captured:
        return skip("refunds %d exceed the captured %d: read it by hand" % (refunded, captured))
    intent = paid.get("provider_payment_id") or None
    payment = Payment(id=paid["id"], intent=intent if intent and intent.startswith("pi_") else None,
                      status="CAPTURED" if captured else "AUTHORIZED", amount_minor=amount, captured_minor=captured,
                      refunded_minor=refunded, credit_minor=credit, created_at=paid.get("created_at") or row["created_at"],
                      authorized_at=paid.get("completed_at") or paid.get("created_at"), refunds=refunds)
    if payment.status == "AUTHORIZED":
        notes.append("payment authorised but never captured in v1: finish or cancel it in v1 before cut-over")
    if credit:
        notes.append("paid %.2f by card and %.2f with v1 store credit (kept as credit on the payment)" % (card / 100, credit / 100))
    if number != v1_number:
        notes.append("number %s in v2 (v1 %s)" % (number, v1_number))
    status = order_status(shipments)
    if status in ("PLACED", "IN_PROGRESS"):
        notes.append("still open in v1 (%s): finish it in v1 before cut-over, or by hand in v2" % status)
    ship_to = {"fullName": (row.get("recipient_name") or "").strip() or None, "phone": row.get("ship_phone") or None,
               "line1": row.get("ship_line1"), "line2": row.get("ship_line2") or None, "city": row.get("ship_city"),
               "state": (row.get("ship_state_region") or "").strip().upper() or None, "postalCode": row.get("ship_postal_code"),
               "country": (row.get("ship_country_code") or "US").strip().upper(), "addressId": None, "instructions": None,
               "lat": None, "lng": None}
    if not ship_to["line1"]:
        ship_to = None  # pickup-only orders have no delivery address
    return Order(id=oid, number=number, v1_number=v1_number, customer_id=customer,
                 currency=(row.get("currency") or "USD").strip().upper()[:3], status=status, items_minor=items,
                 shipping_minor=shipping, tax_minor=tax, discount_minor=discount, total_minor=total, ship_to=ship_to,
                 placed_at=row.get("placed_at") or row["created_at"], created_at=row["created_at"],
                 updated_at=row.get("updated_at") or row["created_at"], shipments=shipments, lines=lines, payment=payment,
                 notes=notes)


def q(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def j(v) -> str:
    return "null" if v is None else q(json.dumps(v, ensure_ascii=False)) + "::jsonb"


def order_statements(orders: list[Order]) -> list[str]:
    out = ["begin;"]
    for o in orders:
        out.append(
            "insert into customer_order (id, number, customer_id, currency, status, items_minor, shipping_minor, tax_minor, "
            "discount_minor, total_minor, ship_to, payment_id, cancel_reason, placed_at, created_at, updated_at, version) values "
            "(%s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::timestamptz, %s::timestamptz, %s::timestamptz, 0) "
            "on conflict (id) do nothing;" % (
                q(o.id), q(o.number), q(o.customer_id), q(o.currency), q(o.status), o.items_minor, o.shipping_minor,
                o.tax_minor, o.discount_minor, o.total_minor, j(o.ship_to), q(o.payment.id if o.payment else None),
                q("Cancelled in AfroTransact v1" if o.status == "CANCELLED" else None), q(o.placed_at), q(o.created_at),
                q(o.updated_at)))
        for s in o.shipments:
            out.append(
                "insert into shipment (id, order_id, seq, seller_org_id, seller_name, fulfilment_type, delivery_method, "
                "pickup_location_id, preferences, status, shipping_minor, tracking_number, delivered_at, status_changed_at, "
                "created_at, updated_at, version) values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, '{}'::jsonb, %s, %s, %s, "
                "%s::timestamptz, %s::timestamptz, %s::timestamptz, %s::timestamptz, 0) on conflict (id) do nothing;" % (
                    q(s.id), q(o.id), s.seq, q(s.seller_org_id), q(s.seller_name), q(s.fulfilment_type), q(s.delivery_method),
                    q(s.pickup_location_id),
                    q(s.status), s.shipping_minor, q(s.tracking_number), q(s.delivered_at), q(s.status_changed_at),
                    q(s.created_at), q(o.updated_at)))
        for ln in o.lines:
            out.append(
                "insert into order_line (id, shipment_id, order_id, line_no, variant_atin, product_atin, title, image_url, "
                "quantity, unit_price_minor, tax_minor, discount_minor, seller_org_id, seller_name) values (%s::uuid, %s::uuid, "
                "%s::uuid, %s, %s, null, %s, %s, %s, %s, %s, %s, %s, %s) on conflict (id) do nothing;" % (
                    q(ln.id), q(ln.shipment_id), q(o.id), ln.line_no, q(ln.variant_atin), q(ln.title), q(ln.image_url),
                    ln.quantity, ln.unit_price_minor, ln.tax_minor, ln.discount_minor, q(ln.seller_org_id), q(ln.seller_name)))
    out.append("commit;")
    return out


def payment_statements(orders: list[Order], fee_schedule: str) -> list[str]:
    out = ["begin;"]
    for o in orders:
        p = o.payment
        if p is None:
            continue
        out.append(
            "insert into payment (id, order_id, customer_id, currency, amount_minor, status, stripe_payment_intent_id, "
            "fee_schedule_id, placed_at, captured_minor, refunded_minor, authorized_at, metadata, created_at, updated_at, "
            "version, multicapture, shopper_id, credit_minor) values (%s::uuid, %s, %s, %s, %s, %s, %s, %s::uuid, %s::timestamptz, "
            "%s, %s, %s::timestamptz, %s, %s::timestamptz, %s::timestamptz, 0, false, %s, %s) on conflict (id) do nothing;" % (
                q(p.id), q(o.id), q(o.customer_id), q(o.currency), p.amount_minor, q(p.status), q(p.intent), q(fee_schedule),
                q(o.placed_at), p.captured_minor, p.refunded_minor, q(p.authorized_at),
                j({"importedFrom": "afrotransact-v1", "v1OrderNumber": o.v1_number}), q(p.created_at), q(o.updated_at),
                q(o.customer_id), p.credit_minor))
        for r in p.refunds:
            out.append(
                "insert into payment_refund (id, payment_id, order_id, stripe_refund_id, currency, amount_minor, status, reason, "
                "lines, created_at, settled_at) values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, '[]'::jsonb, "
                "%s::timestamptz, %s::timestamptz) on conflict (id) do nothing;" % (
                    q(r.id), q(p.id), q(o.id), q(r.stripe_refund_id), q(o.currency), r.amount_minor, q(r.status), q(r.reason),
                    q(r.created_at), q(r.settled_at)))
    out.append("commit;")
    return out


def psql_json(url: str, sql: str, what: str):
    proc = subprocess.run(["psql", "-X", "-A", "-t", url, "-c", sql], capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (%s) failed: %s" % (what, proc.stderr.strip()))
    return json.loads(proc.stdout or "null")


def psql_run(url: str, sql: str, what: str) -> None:
    proc = subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", url], input=sql, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (%s) failed, that transaction was rolled back: %s" % (what, proc.stderr.strip()))


def ids(values) -> str:
    return ",".join(q(str(v)) for v in values) or "null"


def load(args) -> tuple[list[Order], list[Skipped], dict]:
    rows = psql_json(args.v1, EXPORT_SQL, "v1")
    sellers = json.load(open(args.sellers)) if args.sellers else {}
    buyers = {str(r["buyer_id"]) for r in rows if r.get("buyer_id")}
    customers = set(psql_json(args.identity, "select coalesce(json_agg(id::text), '[]'::json) from user_account where id::text = any(array[%s])"
                              % ids(buyers), "identity") or [])
    mine = {r["id"] for r in rows}
    numbers = {v2_number(r.get("order_number") or "") for r in rows} - {None}
    taken = set(psql_json(args.orders, "select coalesce(json_agg(number), '[]'::json) from customer_order where number = any(array[%s]) "
                                       "and id::text <> all(array[%s])" % (ids(numbers), ids(mine)), "orders") or [])
    orders: list[Order] = []
    skipped: list[Skipped] = []
    attempts = sum(len(r.get("payments") or []) for r in rows)
    for r in rows:
        c = convert(r, sellers, customers, taken)
        (skipped if isinstance(c, Skipped) else orders).append(c)
    stats = {"v1_orders": len(rows), "v1_payment_rows": attempts}
    return orders, skipped, stats


def report(orders: list[Order], skipped: list[Skipped], stats: dict) -> str:
    by_status: dict[str, int] = {}
    for o in orders:
        by_status[o.status] = by_status.get(o.status, 0) + 1
    payments = [o.payment for o in orders if o.payment]
    lines = [
        "v1 orders:                  %d" % stats["v1_orders"],
        "orders to import:           %d (%s)" % (len(orders), ", ".join("%s %d" % kv for kv in sorted(by_status.items())) or "none"),
        "  shipments:                %d" % sum(len(o.shipments) for o in orders),
        "  lines:                    %d" % sum(len(o.lines) for o in orders),
        "  money:                    %s %.2f in totals, %.2f captured, %.2f refunded" % (
            "USD", sum(o.total_minor for o in orders) / 100, sum(p.captured_minor for p in payments) / 100,
            sum(p.refunded_minor for p in payments) / 100),
        "  payments:                 %d of %d v1 payment rows (the rest are failed or abandoned attempts)" % (len(payments), stats["v1_payment_rows"]),
        "  refunds:                  %d" % sum(len(p.refunds) for p in payments),
        "skipped:                    %d" % len(skipped)]
    reasons: dict[str, int] = {}
    for s in skipped:
        key = re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27}", "<id>", s.reason)
        key = re.sub(r"\(v1 status [a-z_]+\)", "", key)
        reasons[key] = reasons.get(key, 0) + 1
    lines += ["  %3d  %s" % (n, why) for why, n in sorted(reasons.items(), key=lambda kv: -kv[1])]
    noted = [o for o in orders if o.notes]
    if noted:
        lines.append("to read before cut-over:    %d orders" % len(noted))
        for o in noted:
            lines += ["  %s %s: %s" % (o.number, o.id, n) for n in o.notes]
    return "\n".join(lines)


VERIFY_ORDERS_SQL = """
select coalesce(json_object_agg(o.id::text, json_build_object('total', o.total_minor, 'status', o.status, 'customer', o.customer_id,
  'shipments', (select count(*) from shipment s where s.order_id = o.id),
  'lines', (select count(*) from order_line l where l.order_id = o.id),
  'items', (select coalesce(sum(l.quantity * l.unit_price_minor), 0) from order_line l where l.order_id = o.id),
  'tax', o.tax_minor, 'line_tax', (select coalesce(sum(l.tax_minor), 0) from order_line l where l.order_id = o.id),
  'discount', o.discount_minor, 'line_discount', (select coalesce(sum(l.discount_minor), 0) from order_line l where l.order_id = o.id),
  'shipping', o.shipping_minor, 'shipment_shipping', (select coalesce(sum(s.shipping_minor), 0) from shipment s where s.order_id = o.id),
  'pickup_without_point', (select count(*) from shipment s where s.order_id = o.id and s.delivery_method = 'PICKUP'
                           and coalesce(s.pickup_location_id, '') = ''))), '{}'::json)
from customer_order o where o.id = any(array[%s]::uuid[])
"""
VERIFY_PAYMENTS_SQL = """
select coalesce(json_object_agg(p.id::text, json_build_object('amount', p.amount_minor, 'captured', p.captured_minor, 'credit', p.credit_minor,
  'refunded', p.refunded_minor, 'refunds', (select count(*) from payment_refund r where r.payment_id = p.id))), '{}'::json)
from payment p where p.id = any(array[%s]::uuid[])
"""


def verify(args, orders: list[Order]) -> int:
    got = psql_json(args.orders, VERIFY_ORDERS_SQL % ids(o.id for o in orders), "orders") or {}
    pays = psql_json(args.payments, VERIFY_PAYMENTS_SQL % ids(o.payment.id for o in orders if o.payment), "payments") or {}
    problems = []
    for o in orders:
        g = got.get(o.id)
        if g is None:
            problems.append("%s %s: not in v2 orders" % (o.number, o.id))
            continue
        want = {"total": o.total_minor, "customer": o.customer_id, "shipments": len(o.shipments), "lines": len(o.lines),
                "items": o.items_minor}
        for k, v in want.items():
            if g[k] != v:
                problems.append("%s: %s is %s in v2, %s in v1" % (o.number, k, g[k], v))
        # v2's own Order invariants: totals are the sum of the shipments and lines; a pickup names its pickup point
        for whole, parts in (("tax", "line_tax"), ("discount", "line_discount"), ("shipping", "shipment_shipping")):
            if g[whole] != g[parts]:
                problems.append("%s: order %s %s is not the sum of its lines/shipments %s (v2 cannot load it)" % (o.number, whole, g[whole], g[parts]))
        if g["pickup_without_point"]:
            problems.append("%s: a pickup shipment has no pickup point (v2 cannot load it)" % o.number)
        p = o.payment and pays.get(o.payment.id)
        if o.payment and p is None:
            problems.append("%s: payment %s not in v2 payments" % (o.number, o.payment.id))
        elif o.payment:
            for k, v in {"amount": o.payment.amount_minor, "captured": o.payment.captured_minor, "credit": o.payment.credit_minor,
                         "refunded": o.payment.refunded_minor, "refunds": len(o.payment.refunds)}.items():
                if p[k] != v:
                    problems.append("%s: payment %s is %s in v2, %s in v1" % (o.number, k, p[k], v))
    v1_total = sum(o.total_minor for o in orders)
    v2_total = sum(g["total"] for g in got.values())
    print("orders in v2:               %d of %d" % (len(got), len(orders)))
    print("payments in v2:             %d of %d" % (len(pays), sum(1 for o in orders if o.payment)))
    print("totals:                     v1 %.2f, v2 %.2f" % (v1_total / 100, v2_total / 100))
    print("problems:                   %d" % len(problems))
    for pr in problems:
        print("  " + pr)
    return 1 if problems or v1_total != v2_total else 0


def undo(args, orders: list[Order], skipped: list[Skipped]) -> None:
    """Removes every order, shipment, line, payment and refund whose id is a v1 id: what this import wrote, nothing else."""
    rows = psql_json(args.v1, "select coalesce(json_agg(json_build_object('o', o.id::text, 'p', (select coalesce(json_agg(p.id::text), '[]'::json) "
                              "from payment.payments p where p.order_id = o.id))), '[]'::json) from orders.orders o", "v1") or []
    oids = [r["o"] for r in rows]
    pids = [p for r in rows for p in r["p"]]
    psql_run(args.payments, "begin; delete from payment_refund where payment_id = any(array[%s]::uuid[]); "
                            "delete from payment where id = any(array[%s]::uuid[]); commit;" % (ids(pids), ids(pids)), "payments")
    psql_run(args.orders, "begin; delete from order_line where order_id = any(array[%s]::uuid[]); "
                          "delete from shipment where order_id = any(array[%s]::uuid[]); "
                          "delete from customer_order where id = any(array[%s]::uuid[]); commit;" % (ids(oids), ids(oids), ids(oids)), "orders")
    print("removed from v2 every order and payment whose id is a v1 id (%d v1 orders, %d v1 payments)" % (len(oids), len(pids)))


def norm_line(s: str | None) -> str:
    return " ".join(re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).split())


def stores(args) -> None:
    rows = psql_json(args.v1, "select coalesce(json_agg(row_to_json(t)), '[]'::json) from (select so.store_id::text as id, "
                              "max(st.name) as name, count(*) as shipments from orders.sub_orders so left join seller.stores st "
                              "on st.id = so.store_id group by so.store_id order by count(*) desc) t", "v1")
    orgs = []
    if args.seller:
        orgs = psql_json(args.seller,
                         "select coalesce(json_agg(json_build_object('id', id, 'name', display_name)), '[]'::json) from organisation "
                         "where kind = 'SELLER'", "v2 organisations") or []
    points = []
    if args.carrier:
        import urllib.request
        with urllib.request.urlopen(args.carrier.rstrip("/") + "/v1/pickup-locations", timeout=20) as res:
            body = json.loads(res.read())
        points = [pt for pt in (body.get("items", body) if isinstance(body, dict) else body) if pt.get("active", True)]
    v1_points = psql_json(args.v1, "select coalesce(json_object_agg(store_id, loc), '{}'::json) from (select distinct on (store_id) "
                                   "store_id::text, pickup_location_json::json as loc from orders.sub_orders where delivery_method = 'pickup' "
                                   "and pickup_location_json ~ '^\\s*\\{' order by store_id, created_at desc) t", "v1") or {}
    template = {}
    for r in rows:
        guess = next((o for o in orgs if r.get("name") and r["name"].lower() in o["name"].lower()), None)
        house = r["id"] == "00000000-0000-0000-0000-00000000a710"  # v1 at.inventory.house-store-id: AfroTransact's own stock
        org = "org_afrotransact_retail" if house else (guess or {}).get("id", "")
        v1p = v1_points.get(r["id"]) or {}
        same_place = [pt for pt in points if v1p and norm_line(pt.get("address", {}).get("line1")) == norm_line(v1p.get("line1"))
                      and (pt.get("address", {}).get("postalCode") or "")[:5] == (v1p.get("postal_code") or "")[:5]]
        own = [pt for pt in points if pt.get("ownerOrg") == org]
        pick = same_place[0] if len(same_place) == 1 else (own[0] if len(own) == 1 and not house else None)
        template[r["id"]] = {"orgId": org,
                             "name": "AfroTransact" if house else (guess or {}).get("name", r.get("name") or ""),
                             "fulfilment": "RETAIL_1P" if house else "SELLER_FULFILLED",
                             "pickupLocationId": (pick or {}).get("id", ""),
                             "_v1": "%s, %d shipments" % ("house store" if house else (r.get("name") or "unnamed store"), r["shipments"])}
        if v1p:
            template[r["id"]]["_v1Pickup"] = ", ".join(x for x in (v1p.get("name"), v1p.get("line1"), v1p.get("city"), v1p.get("postal_code")) if x) + \
                ("" if pick in same_place else "  <- v2's only pickup point for this seller is elsewhere (%s): check it is the same place"
                 % ", ".join(x for x in (pick.get("name"), pick.get("address", {}).get("line1"), pick.get("address", {}).get("city")) if x)
                 if pick else "  <- no v2 pickup point at this address: create it in v2, then set pickupLocationId")
    print(json.dumps(template, indent=2, ensure_ascii=False))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["stores", "report", "sql", "apply", "verify", "undo"])
    p.add_argument("--v1", required=True, help="v1 database URL (orders, payment, seller schemas)")
    p.add_argument("--orders", help="v2 orders schema URL")
    p.add_argument("--payments", help="v2 payments schema URL")
    p.add_argument("--identity", help="v2 identity schema URL (customers must already be imported)")
    p.add_argument("--sellers", help="JSON: v1 store id -> {orgId, name, fulfilment[, ship]}")
    p.add_argument("--seller", help="v2 seller schema URL (stores: suggests the organisation by name)")
    p.add_argument("--carrier", help="v2 carrier-gateway URL (stores: suggests the pickup point), e.g. http://localhost:8200/modules/carrier-gateway")
    p.add_argument("--fee-schedule", help="v2 fee schedule id for imported payments (default: the one in effect now)")
    args = p.parse_args()
    if args.command == "stores":
        stores(args)
        return
    for name in ("orders", "payments", "identity", "sellers"):
        if not getattr(args, name):
            sys.exit("--%s is required for %s" % (name, args.command))
    orders, skipped, stats = load(args)
    if args.command == "report":
        print(report(orders, skipped, stats))
        return
    if args.command == "verify":
        sys.exit(verify(args, orders))
    if args.command == "undo":
        undo(args, orders, skipped)
        return
    fee = args.fee_schedule or psql_json(args.payments, "select to_json(id::text) from fee_schedule where effective_from <= now() "
                                                        "order by effective_from desc limit 1", "payments")
    if not fee:
        sys.exit("no fee schedule in v2 payments: pass --fee-schedule")
    if args.command == "sql":
        print("-- v2 orders schema\n" + "\n".join(order_statements(orders)))
        print("-- v2 payments schema\n" + "\n".join(payment_statements(orders, fee)))
        return
    psql_run(args.orders, "\n".join(order_statements(orders)), "orders")
    psql_run(args.payments, "\n".join(payment_statements(orders, fee)), "payments")
    print(report(orders, skipped, stats))


if __name__ == "__main__":
    main()
