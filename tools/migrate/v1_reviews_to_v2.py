#!/usr/bin/env python3
"""Copy v1 product reviews into v2, onto the products the seller re-uploaded, after the users and orders imports.

v1 products are not migrated (they are re-uploaded and stay off sale until their tax review), so each v1 product is matched
to its v2 product first: same seller (through sellers.json, as for orders) and the same title once case, spacing and
punctuation are ignored. `map` writes that matching for a person to check; an edited file passed back with --product-map
wins (set "productId" by hand for a product that was renamed). A v2 review also names the order it came from: the
reviewer's imported order that holds the product. Reviews whose product is not in v2 yet, or that have no imported order,
wait and are listed; run again after the next re-upload and they come in. Nothing is invented: no product, no review.

  v1_reviews_to_v2.py map     --v1 ... --catalog ... --sellers sellers.json > product-map.json   # read and correct it
  v1_reviews_to_v2.py report  --v1 ... --catalog ... --orders ... --identity ... --sellers ... [--product-map product-map.json]
  v1_reviews_to_v2.py sql | apply | verify   (same)
  v1_reviews_to_v2.py undo    (same)          # remove the reviews whose id is a v1 id, rebuild those products' ratings

Reviews land PUBLISHED with their v1 date, rating, title, text and the seller's reply, under the reviewer's first name and
initial as v2 shows them; each touched product's rating summary is rebuilt from its published reviews exactly as catalog
does. A customer who already reviewed the product in v2 keeps that review. The storefront search keeps its old star counts
until the products are next indexed.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import unicodedata
from dataclasses import dataclass

EXPORT_SQL = """
select coalesce(json_agg(row_to_json(t) order by t.created_at), '[]'::json) from (
  select r.id, r.product_id::text, r.user_id::text, r.rating, r.title, r.body, r.created_at, r.seller_reply, r.seller_reply_at,
         coalesce(cp.title, (select i.product_title from orders.order_items i where i.product_id = r.product_id
                             order by i.id desc limit 1)) as product_title,
         coalesce(cp.store_id, r.store_id, (select so.store_id from orders.order_items i join orders.sub_orders so on so.id = i.sub_order_id
                                           where i.product_id = r.product_id order by so.created_at desc limit 1))::text as store_id,
         (select coalesce(json_agg(o.id::text order by o.created_at desc), '[]'::json) from orders.orders o
            where o.buyer_id = r.user_id and exists (select 1 from orders.sub_orders so join orders.order_items i on i.sub_order_id = so.id
                                                      where so.order_id = o.id and i.product_id = r.product_id)) as orders
  from review.reviews r left join catalog.products cp on cp.id = r.product_id
) t
"""


@dataclass
class Review:
    id: str
    product_id: str
    atin: str
    product_title: str
    seller_org_id: str
    customer_id: str
    reviewer_name: str
    order_id: str
    order_number: str
    rating: int
    title: str | None
    body: str | None
    created_at: str
    reply_text: str | None
    reply_by: str | None
    reply_at: str | None


@dataclass
class Waiting:
    id: str
    reason: str


def norm(title: str | None) -> str:
    t = unicodedata.normalize("NFKD", title or "").encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", t).split())


def psql_json(url: str, sql: str, what: str):
    proc = subprocess.run(["psql", "-X", "-A", "-t", url, "-c", sql], capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (%s) failed: %s" % (what, proc.stderr.strip()))
    return json.loads(proc.stdout or "null")


def q(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def ids(values) -> str:
    return ",".join(q(str(v)) for v in values) or "null"


def build_map(rows: list[dict], sellers: dict, catalog: dict[str, list[dict]], edited: dict) -> dict:
    """v1 product id -> {v1Title, store, orgId, productId, atin, title, match}. An edited entry with a productId wins."""
    out = {}
    for r in rows:
        pid = r["product_id"]
        if pid in out:
            continue
        hand = edited.get(pid) or {}
        org = (sellers.get(str(r.get("store_id"))) or {}).get("orgId")
        entry = {"v1Title": r.get("product_title"), "store": r.get("store_id"), "orgId": org,
                 "productId": None, "atin": None, "title": None, "match": "none"}
        if hand.get("productId"):
            found = next((p for ps in catalog.values() for p in ps if p["id"] == hand["productId"]), None)
            entry.update(match="by hand" if found else "by hand, but that product is not in v2",
                         **({"productId": found["id"], "atin": found["atin"], "title": found["title"], "orgId": found["org"]} if found else {}))
        elif not org:
            entry["match"] = "store not in sellers.json"
        else:
            hits = [p for p in catalog.get(org, []) if norm(p["title"]) == norm(r.get("product_title"))]
            if len(hits) == 1:
                entry.update(match="title", productId=hits[0]["id"], atin=hits[0]["atin"], title=hits[0]["title"])
            elif hits:
                entry.update(match="ambiguous: %d v2 products share the title, set productId" % len(hits),
                             candidates=[{"productId": h["id"], "atin": h["atin"], "title": h["title"]} for h in hits])
        out[pid] = entry
    return out


def initials(first: str | None, last: str | None) -> str:
    first, last = (first or "").strip(), (last or "").strip()
    return ("%s %s." % (first, last[0].upper()) if last else first or "AfroTransact customer")[:120]


def convert(r: dict, pmap: dict, people: dict, orders: dict, sellers_by_org: dict, already: set) -> Review | Waiting:
    m = pmap.get(r["product_id"]) or {}
    if not m.get("productId"):
        return Waiting(r["id"], "product %r is not matched to a v2 product (%s): re-upload it, or set productId in the map"
                       % (r.get("product_title"), m.get("match", "none")))
    person = people.get(r["user_id"])
    if person is None:
        return Waiting(r["id"], "reviewer %s is not in v2 (not imported by the users import)" % r["user_id"])
    order = next((orders[o] for o in r.get("orders") or [] if o in orders), None)
    if order is None:
        return Waiting(r["id"], "no imported order of this reviewer holds %r (v2 reviews come from an order)" % r.get("product_title"))
    if (m["productId"], r["user_id"]) in already:
        return Waiting(r["id"], "the reviewer already reviewed this product in v2; theirs stays")
    rating = int(r.get("rating") or 0)
    if not 1 <= rating <= 5:
        return Waiting(r["id"], "rating %r is not 1 to 5" % r.get("rating"))
    reply = (r.get("seller_reply") or "").strip() or None
    return Review(id=r["id"], product_id=m["productId"], atin=m["atin"], product_title=(m.get("title") or r.get("product_title") or "")[:200],
                  seller_org_id=m["orgId"], customer_id=r["user_id"], reviewer_name=initials(person.get("first"), person.get("last")),
                  order_id=order["id"], order_number=order["number"], rating=rating,
                  title=((r.get("title") or "").strip() or None) and r["title"].strip()[:120], body=(r.get("body") or "").strip() or None,
                  created_at=r["created_at"], reply_text=reply, reply_by=sellers_by_org.get(m["orgId"]) if reply else None,
                  reply_at=(r.get("seller_reply_at") or r["created_at"]) if reply else None)


def statements(reviews: list[Review]) -> list[str]:
    out = ["begin;"]
    for v in reviews:
        out.append(
            "insert into product_review (id, product_id, atin, product_title, seller_org_id, customer_id, reviewer_name, order_id, "
            "order_number, rating, title, body, photos, status, created_at, updated_at, reply_text, reply_by, reply_at) values "
            "(%s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, '[]'::jsonb, 'PUBLISHED', %s::timestamptz, %s::timestamptz, "
            "%s, %s, %s::timestamptz) on conflict do nothing;" % (
                q(v.id), q(v.product_id), q(v.atin), q(v.product_title), q(v.seller_org_id), q(v.customer_id), q(v.reviewer_name),
                q(v.order_id), q(v.order_number), v.rating, q(v.title), q(v.body), q(v.created_at), q(v.created_at),
                q(v.reply_text), q(v.reply_by), q(v.reply_at)))
    # The rating summary of every touched product, rebuilt from its published reviews as catalog's rewriteRating does.
    for pid, atin in sorted({(v.product_id, v.atin) for v in reviews}):
        out.append(
            "insert into product_rating (product_id, atin, average, review_count, star1, star2, star3, star4, star5, updated_at) "
            "select %s::uuid, %s, round(sum(rating)::numeric / count(*), 2), count(*), count(*) filter (where rating = 1), "
            "count(*) filter (where rating = 2), count(*) filter (where rating = 3), count(*) filter (where rating = 4), "
            "count(*) filter (where rating = 5), now() from product_review where product_id = %s::uuid and status = 'PUBLISHED' "
            "having count(*) > 0 on conflict (product_id) do update set average = excluded.average, review_count = excluded.review_count, "
            "star1 = excluded.star1, star2 = excluded.star2, star3 = excluded.star3, star4 = excluded.star4, star5 = excluded.star5, "
            "updated_at = excluded.updated_at;" % (q(pid), q(atin), q(pid)))
    out.append("commit;")
    return out


def catalog_products(args, orgs: set[str]) -> dict[str, list[dict]]:
    rows = psql_json(args.catalog, "select coalesce(json_agg(json_build_object('id', id::text, 'atin', atin, 'title', title, 'org', owner_org)), "
                                   "'[]'::json) from product where owner_org = any(array[%s]) and status <> 'DELETED'" % ids(orgs), "catalog") or []
    out: dict[str, list[dict]] = {}
    for p in rows:
        out.setdefault(p["org"], []).append(p)
    return out


def load(args):
    rows = psql_json(args.v1, EXPORT_SQL, "v1") or []
    sellers = json.load(open(args.sellers))
    edited = json.load(open(args.product_map)) if args.product_map else {}
    orgs = {s["orgId"] for s in sellers.values() if s.get("orgId")} | {e["orgId"] for e in edited.values() if e.get("orgId")}
    pmap = build_map(rows, sellers, catalog_products(args, orgs), edited)
    if args.command == "map":
        return rows, pmap, [], []
    users = {r["user_id"] for r in rows}
    people = psql_json(args.identity, "select coalesce(json_object_agg(id::text, json_build_object('first', first_name, 'last', last_name)), '{}'::json) "
                                      "from user_account where id::text = any(array[%s])" % ids(users), "identity") or {}
    order_ids = {o for r in rows for o in r.get("orders") or []}
    orders = psql_json(args.orders, "select coalesce(json_object_agg(id::text, json_build_object('id', id::text, 'number', number)), '{}'::json) "
                                    "from customer_order where id::text = any(array[%s])" % ids(order_ids), "orders") or {}
    products = {m["productId"] for m in pmap.values() if m.get("productId")}
    mine = [r["id"] for r in rows]
    already = {(a["p"], a["c"]) for a in psql_json(
        args.catalog, "select coalesce(json_agg(json_build_object('p', product_id::text, 'c', customer_id)), '[]'::json) from product_review "
                      "where product_id::text = any(array[%s]) and status <> 'DELETED' and id::text <> all(array[%s])" % (ids(products), ids(mine)),
        "catalog") or []}
    sellers_by_org = {s["orgId"]: s.get("name") or s["orgId"] for s in sellers.values() if s.get("orgId")}
    reviews, waiting, seen = [], [], set()
    for r in rows:
        c = convert(r, pmap, people, orders, sellers_by_org, already)
        if isinstance(c, Review):
            if (c.product_id, c.customer_id) in seen:  # two v1 products became one v2 product: v2 keeps one review each
                c = Waiting(r["id"], "the reviewer has another v1 review that maps to the same v2 product")
            else:
                seen.add((c.product_id, c.customer_id))
        (reviews if isinstance(c, Review) else waiting).append(c)
    return rows, pmap, reviews, waiting


def report(rows, pmap, reviews, waiting) -> str:
    matched = sum(1 for m in pmap.values() if m.get("productId"))
    lines = ["v1 reviews:                 %d" % len(rows),
             "v1 products reviewed:       %d (%d matched to a v2 product)" % (len(pmap), matched),
             "reviews to import:          %d" % len(reviews),
             "  with a seller reply:      %d" % sum(1 for v in reviews if v.reply_text),
             "waiting:                    %d (run again after the next re-upload)" % len(waiting)]
    lines += ["  %s: %s" % (w.id, w.reason) for w in waiting]
    unmatched = [(pid, m) for pid, m in pmap.items() if not m.get("productId")]
    if unmatched:
        lines.append("products to re-upload or match by hand:")
        lines += ["  %s %r (%s)" % (pid, m.get("v1Title"), m.get("match")) for pid, m in unmatched]
    return "\n".join(lines)


def verify(args, reviews: list[Review]) -> int:
    got = psql_json(args.catalog, "select coalesce(json_object_agg(id::text, json_build_object('rating', rating, 'status', status, 'product', product_id::text)), "
                                  "'{}'::json) from product_review where id::text = any(array[%s])" % ids(v.id for v in reviews), "catalog") or {}
    products = {v.product_id for v in reviews}
    rating = psql_json(args.catalog, "select coalesce(json_object_agg(r.product_id::text, json_build_object('count', r.review_count, "
                                     "'published', (select count(*) from product_review x where x.product_id = r.product_id and x.status = 'PUBLISHED'))), "
                                     "'{}'::json) from product_rating r where r.product_id::text = any(array[%s])" % ids(products), "catalog") or {}
    problems = []
    for v in reviews:
        g = got.get(v.id)
        if g is None:
            problems.append("review %s: not in v2" % v.id)
        elif (g["rating"], g["status"], g["product"]) != (v.rating, "PUBLISHED", v.product_id):
            problems.append("review %s: %s in v2" % (v.id, g))
    for pid in products:
        s = rating.get(pid)
        if s is None or s["count"] != s["published"]:
            problems.append("product %s: rating summary %s does not match its published reviews" % (pid, s))
    print("reviews in v2:              %d of %d" % (len(got), len(reviews)))
    print("rating summaries rebuilt:   %d of %d" % (sum(1 for p in products if p in rating), len(products)))
    print("problems:                   %d" % len(problems))
    for p in problems:
        print("  " + p)
    return 1 if problems else 0


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["map", "report", "sql", "apply", "verify", "undo"])
    p.add_argument("--v1", required=True, help="v1 database URL (review, catalog, orders schemas)")
    p.add_argument("--catalog", required=True, help="v2 catalog schema URL")
    p.add_argument("--sellers", required=True, help="the sellers.json the orders import used")
    p.add_argument("--orders", help="v2 orders schema URL")
    p.add_argument("--identity", help="v2 identity schema URL")
    p.add_argument("--product-map", help="a product map from `map`, corrected by hand (its productId entries win)")
    args = p.parse_args()
    if args.command not in ("map", "undo"):
        for name in ("orders", "identity"):
            if not getattr(args, name):
                sys.exit("--%s is required for %s" % (name, args.command))
    if args.command == "undo":
        v1_ids = psql_json(args.v1, "select coalesce(json_agg(id::text), '[]'::json) from review.reviews", "v1") or []
        sql = ("begin; create temp table touched on commit drop as select distinct product_id, atin from product_review where id = any(array[%s]::uuid[]); "
               "delete from product_review where id = any(array[%s]::uuid[]); "
               "delete from product_rating r using touched t where r.product_id = t.product_id and not exists "
               "(select 1 from product_review x where x.product_id = t.product_id and x.status = 'PUBLISHED'); "
               "update product_rating r set average = s.average, review_count = s.n, star1 = s.s1, star2 = s.s2, star3 = s.s3, star4 = s.s4, "
               "star5 = s.s5, updated_at = now() from (select product_id, round(sum(rating)::numeric / count(*), 2) as average, count(*) as n, "
               "count(*) filter (where rating = 1) s1, count(*) filter (where rating = 2) s2, count(*) filter (where rating = 3) s3, "
               "count(*) filter (where rating = 4) s4, count(*) filter (where rating = 5) s5 from product_review where status = 'PUBLISHED' "
               "and product_id in (select product_id from touched) group by product_id) s where r.product_id = s.product_id; commit;"
               % (ids(v1_ids), ids(v1_ids)))
        proc = subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", args.catalog], input=sql, capture_output=True, text=True)
        if proc.returncode != 0:
            sys.exit("psql (catalog) failed, nothing was removed: " + proc.stderr.strip())
        print("removed from v2 every review whose id is a v1 id (%d v1 reviews); their products' ratings rebuilt" % len(v1_ids))
        return
    rows, pmap, reviews, waiting = load(args)
    if args.command == "map":
        print(json.dumps(pmap, indent=2, ensure_ascii=False))
    elif args.command == "report":
        print(report(rows, pmap, reviews, waiting))
    elif args.command == "verify":
        sys.exit(verify(args, reviews))
    elif args.command == "sql":
        print("\n".join(statements(reviews)))
    else:
        proc = subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", args.catalog], input="\n".join(statements(reviews)),
                              capture_output=True, text=True)
        if proc.returncode != 0:
            sys.exit("psql (catalog) failed, nothing was imported: " + proc.stderr.strip())
        print(report(rows, pmap, reviews, waiting))


if __name__ == "__main__":
    main()
