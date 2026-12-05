#!/usr/bin/env python3
"""Create test users in the LOCAL v1 stack (afrot/refined), one per case the v2 import has to handle.

Users are made through v1's own Keycloak admin API, so their password hashes are the ones Keycloak really writes (argon2
by default, PBKDF2 by switching the realm's hash policy for one user and back), and their profile and addresses go into v1's
user-profile tables the way v1 keeps them. Every test user's email is migrate-test+<case>@example.com; a re-run deletes the
previous ones first (in v1 only; the rehearsal clears them from v2).

Generated passwords go to .local/migrate/v1-test-users.json (git-ignored, 0600) for signin_check.py, never to the screen.
The Keycloak admin login is read from the running v1 container's environment. Local only: it refuses any non-local URL.

With --order-store and --order-title it also gives the test users v1 order history for the orders and reviews imports
(numbers MIGT-..., replaced on every run): a delivered, paid order with a partial refund whose first product has the title of
a product the seller already has in v2 (its review, with a seller reply, must land) and a second product v2 does not have
(its review must wait); a collected pickup order from that store; and an abandoned checkout that must not move.

  v1_seed_users.py [--keycloak-url http://localhost:8180] [--v1-db postgresql://...@localhost:5433/afrotransact]
                   [--order-store <v1 store id> --order-title "<title of a v2 product of that store's organisation>"]
"""
from __future__ import annotations

import argparse
import json
import os
import secrets
import string
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

from pgurl import psql_target, resolve

REALM = "afrotransact"
PREFIX = "migrate-test+"
DOMAIN = "@example.com"
OUT = Path(".local/migrate/v1-test-users.json")
HOUSE_STORE = "00000000-0000-0000-0000-00000000a710"  # v1 at.inventory.house-store-id


def password(extra: str = "") -> str:
    """Meets v1's policy (8+, an upper-case letter, a digit)."""
    alphabet = string.ascii_letters + string.digits
    return "Mt" + "".join(secrets.choice(alphabet) for _ in range(14)) + "7" + extra


# case -> what it proves. `expect` is what signin_check.py must see on v2.
CASES = [
    {"case": "argon2", "first": "Ada", "last": "Argon", "why": "argon2id password (Keycloak 26 default) signs in unchanged",
     "expect": "signs-in"},
    {"case": "unicode", "first": "Ngozi", "last": "Ụ̀nị́kọ́dụ̀", "why": "non-ASCII password and name", "pw_extra": "-ñé€ọ",
     "expect": "signs-in"},
    {"case": "pbkdf2", "first": "Pat", "last": "Pbkdf", "why": "older PBKDF2-SHA256 password", "hash": "pbkdf2-sha256",
     "expect": "signs-in"},
    {"case": "unverified", "first": "Uche", "last": "Unverified", "why": "email not verified stays unverified: v2 refuses the password until Forgot password confirms the email",
     "verified": False, "expect": "refused"},
    {"case": "phone", "first": "Femi", "last": "Phone", "why": "valid phone attribute becomes phone_e164",
     "attrs": {"phoneNumber": ["+1 214 555 0123"]}, "expect": "signs-in"},
    {"case": "badphone", "first": "Bola", "last": "Badphone", "why": "unusable phone is dropped, account still imports",
     "attrs": {"phoneNumber": ["555-0123"]}, "expect": "signs-in"},
    {"case": "disabled", "first": "Dayo", "last": "Disabled", "why": "disabled account stays disabled: right password refused",
     "enabled": False, "expect": "refused"},
    {"case": "seller", "first": "Sade", "last": "Seller", "why": "seller role; a real address typed loosely is verified and standardized, one too long",
     "roles": ["seller"], "expect": "signs-in",
     "addresses": [
         {"label": "home", "line1": "1500 marilla street", "city": "dallas", "state": "Texas", "postal_code": "75201",
          "country_code": "US", "phone": "(214) 555-0199", "is_default": True},
         {"label": "work", "line1": "1 Commerce St", "line2": "Suite " + "9" * 60, "city": "Dallas", "state": "TX",
          "postal_code": "75202", "country_code": "US", "is_default": False}]},
    {"case": "admin", "first": "Ayo", "last": "Admin", "why": "admin role maps to a staff role", "roles": ["admin"],
     "expect": "signs-in"},
    {"case": "shopper", "first": "Kemi", "last": "Shopper", "why": "an address Google cannot find moves unverified; missing ZIP reported",
     "expect": "signs-in",
     "addresses": [
         {"label": "home", "line1": "99999 Nowhere Blvd", "city": "Houston", "state": "tx", "postal_code": "77002",
          "country_code": "us", "phone": "7135550101", "is_default": True},
         {"label": "mum", "line1": "3 Unknown Way", "city": "Austin", "state": "TX", "postal_code": None,
          "country_code": "US", "is_default": False}]},
    {"case": "google", "first": "Gbenga", "last": "Google", "why": "social-only account: no password, Google link kept",
     "social": "google", "expect": "no-password"},
]


class Keycloak:
    def __init__(self, base: str, user: str, pw: str):
        self.base = base.rstrip("/")
        body = urllib.parse.urlencode({"grant_type": "password", "client_id": "admin-cli", "username": user, "password": pw}).encode()
        self.token = self._json("POST", "/realms/master/protocol/openid-connect/token", body,
                                {"Content-Type": "application/x-www-form-urlencoded"}, auth=False)["access_token"]

    def _json(self, method: str, path: str, body: bytes | None = None, headers: dict | None = None, auth: bool = True):
        h = dict(headers or {})
        if auth:
            h["Authorization"] = "Bearer " + self.token
        req = urllib.request.Request(self.base + path, data=body, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                raw = res.read()
                loc = res.headers.get("Location")
        except urllib.error.HTTPError as e:
            sys.exit("Keycloak %s %s: %d %s" % (method, path, e.code, e.read().decode(errors="replace")[:300]))
        if loc:
            return {"location": loc}
        return json.loads(raw) if raw else {}

    def call(self, method: str, path: str, payload=None):
        body = json.dumps(payload).encode() if payload is not None else None
        return self._json(method, "/admin/realms/" + REALM + path, body, {"Content-Type": "application/json"})


def admin_login() -> tuple[str, str]:
    env = subprocess.run(["docker", "inspect", "-f", "{{range .Config.Env}}{{println .}}{{end}}", "afrotransact-keycloak"],
                         capture_output=True, text=True)
    if env.returncode != 0:
        sys.exit("v1 Keycloak container (afrotransact-keycloak) is not running: make migrate-v1-up")
    vals = dict(line.split("=", 1) for line in env.stdout.splitlines() if "=" in line)
    user = vals.get("KEYCLOAK_ADMIN") or vals.get("KC_BOOTSTRAP_ADMIN_USERNAME")
    pw = vals.get("KEYCLOAK_ADMIN_PASSWORD") or vals.get("KC_BOOTSTRAP_ADMIN_PASSWORD")
    if not user or not pw:
        sys.exit("could not read the Keycloak admin login from the v1 container")
    return user, pw


def psql(url: str, sql: str) -> str:
    _u, _env = psql_target(url)
    proc = subprocess.run(["psql", "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", _u], env=_env, input=sql, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (v1) failed: " + proc.stderr.strip())
    return proc.stdout


def q(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    return "'" + str(v).replace("'", "''") + "'"


def local_only(url: str, what: str) -> None:
    host = urllib.parse.urlsplit(url).hostname or ""
    if host not in ("localhost", "127.0.0.1", "::1"):
        sys.exit("%s must be a local address, got %s: this script only seeds the local v1 stack" % (what, host))


def seed_orders(v1_db: str, users: dict[str, str], store: str, title: str) -> int:
    """v1 order history for the test users; returns how many orders were made (3 when both users exist)."""
    shopper, seller = users.get("shopper"), users.get("seller")
    if not shopper or not seller:
        return 0
    o1, o2, o3 = (str(uuid.uuid4()) for _ in range(3))
    s1, s2 = str(uuid.uuid4()), str(uuid.uuid4())
    p_match, p_gone = str(uuid.uuid4()), str(uuid.uuid4())
    pay1 = str(uuid.uuid4())
    tag = secrets.token_hex(3).upper()
    addr = "'Kemi Shopper', '1500 Marilla St', null, 'Dallas', 'TX', '75201', 'US', '+12145550101'"
    sql = [
        "begin;",
        # o1: delivered, paid, partly refunded; lines 2 x matched product + 1 x a product v2 does not have
        "insert into orders.orders (id, buyer_id, order_number, status, subtotal_cents, tax_cents, shipping_cost_cents, total_cents, "
        "currency, discount_cents, shipping_discount_cents, store_credit_applied_cents, recipient_name, ship_line1, ship_line2, ship_city, "
        "ship_state_region, ship_postal_code, ship_country_code, ship_phone, placed_at, created_at, updated_at) values "
        "(%s, %s, %s, 'completed', 3500, 289, 599, 4188, 'usd', 200, 0, 0, %s, now() - interval '40 days', now() - interval '40 days', "
        "now() - interval '30 days');" % (q(o1), q(shopper), q("MIGT-%s-1" % tag), addr),
        "insert into orders.sub_orders (id, order_id, store_id, subtotal_cents, shipping_cost_cents, fulfillment_status, delivery_method, "
        "tracking_number, delivered_at, created_at) values (%s, %s, %s, 3500, 599, 'delivered', 'ship', 'MIGT-TRACK-1', "
        "now() - interval '35 days', now() - interval '40 days');" % (q(s1), q(o1), q(store)),
        "insert into orders.order_items (id, sub_order_id, variant_id, product_id, product_title, variant_name, quantity, unit_price_cents) "
        "values (%s, %s, %s, %s, %s, 'Default', 2, 1250), (%s, %s, %s, %s, 'Discontinued Yam Flour (migrate test)', '1 kg', 1, 1000);" % (
            q(str(uuid.uuid4())), q(s1), q(str(uuid.uuid4())), q(p_match), q(title),
            q(str(uuid.uuid4())), q(s1), q(str(uuid.uuid4())), q(p_gone)),
        # v1 keeps one payment row per order (uq_payments_order)
        "insert into payment.payments (id, order_id, provider, provider_payment_id, status, amount_cents, currency, created_at, completed_at) "
        "values (%s, %s, 'stripe', %s, 'succeeded', 4188, 'usd', now() - interval '40 days', now() - interval '40 days');" % (
            q(pay1), q(o1), q("pi_migt_ok_%s" % tag.lower())),
        "insert into payment.refunds (id, payment_id, order_id, sub_order_id, amount_cents, currency, stripe_refund_id, status, reason, "
        "initiated_by, created_at, succeeded_at) values (%s, %s, %s, %s, 1000, 'usd', %s, 'succeeded', 'Item out of stock', 'seller', "
        "now() - interval '34 days', now() - interval '34 days');" % (q(str(uuid.uuid4())), q(pay1), q(o1), q(s1), q("re_migt_%s" % tag.lower())),
        "insert into review.reviews (id, product_id, user_id, rating, title, body, verified_purchase, created_at, store_id, seller_reply, "
        "seller_reply_at) values (%s, %s, %s, 5, 'Tastes like home', 'Arrived quickly and well packed.', true, now() - interval '33 days', "
        "%s, 'Thank you, Kemi!', now() - interval '32 days'), (%s, %s, %s, 3, 'Fine', 'Good, but no longer sold.', true, "
        "now() - interval '33 days', %s, null, null);" % (
            q(str(uuid.uuid4())), q(p_match), q(shopper), q(store), q(str(uuid.uuid4())), q(p_gone), q(shopper), q(store)),
        # o2: the seller test user collected a pickup order from the same store (its v2 pickup point is in sellers.json)
        "insert into orders.orders (id, buyer_id, order_number, status, subtotal_cents, tax_cents, shipping_cost_cents, total_cents, currency, "
        "discount_cents, shipping_discount_cents, store_credit_applied_cents, placed_at, created_at, updated_at) values "
        "(%s, %s, %s, 'completed', 1500, 124, 0, 1624, 'usd', 0, 0, 0, now() - interval '20 days', now() - interval '20 days', "
        "now() - interval '19 days');" % (q(o2), q(seller), q("MIGT-%s-2" % tag)),
        "insert into orders.sub_orders (id, order_id, store_id, subtotal_cents, shipping_cost_cents, fulfillment_status, delivery_method, "
        "delivered_at, created_at) values (%s, %s, %s, 1500, 0, 'picked_up', 'pickup', now() - interval '19 days', now() - interval '20 days');"
        % (q(s2), q(o2), q(store)),
        "insert into orders.order_items (id, sub_order_id, variant_id, product_id, product_title, variant_name, quantity, unit_price_cents) "
        "values (%s, %s, %s, %s, 'Plantain Chips (migrate test)', 'Default', 3, 500);" % (q(str(uuid.uuid4())), q(s2), q(str(uuid.uuid4())), q(str(uuid.uuid4()))),
        "insert into payment.payments (id, order_id, provider, provider_payment_id, status, amount_cents, currency, created_at, completed_at) "
        "values (%s, %s, 'stripe', %s, 'succeeded', 1624, 'usd', now() - interval '20 days', now() - interval '20 days');" % (
            q(str(uuid.uuid4())), q(o2), q("pi_migt_pickup_%s" % tag.lower())),
        # o3: an abandoned checkout (never paid): must not move
        "insert into orders.orders (id, buyer_id, order_number, status, subtotal_cents, tax_cents, shipping_cost_cents, total_cents, currency, "
        "discount_cents, shipping_discount_cents, store_credit_applied_cents, created_at, updated_at) values (%s, %s, %s, 'pending', 1000, 0, "
        "0, 1000, 'usd', 0, 0, 0, now() - interval '5 days', now() - interval '5 days');" % (q(o3), q(shopper), q("MIGT-%s-3" % tag)),
        "insert into payment.payments (id, order_id, provider, status, amount_cents, currency, created_at) values (%s, %s, 'stripe', "
        "'requires_payment_method', 1000, 'usd', now() - interval '5 days');" % (q(str(uuid.uuid4())), q(o3)),
        "commit;"]
    psql(v1_db, "\n".join(sql))
    return 3


def clear_orders(v1_db: str) -> None:
    """Removes the previous run's MIGT- orders, their payments, refunds and the reviews of their products."""
    psql(v1_db, "begin;"
         "delete from review.reviews where product_id in (select i.product_id from orders.order_items i join orders.sub_orders s on s.id = i.sub_order_id "
         "join orders.orders o on o.id = s.order_id where o.order_number like 'MIGT-%');"
         "delete from payment.refunds where order_id in (select id from orders.orders where order_number like 'MIGT-%');"
         "delete from payment.payments where order_id in (select id from orders.orders where order_number like 'MIGT-%');"
         "delete from orders.order_items where sub_order_id in (select s.id from orders.sub_orders s join orders.orders o on o.id = s.order_id "
         "where o.order_number like 'MIGT-%');"
         "delete from orders.sub_orders where order_id in (select id from orders.orders where order_number like 'MIGT-%');"
         "delete from orders.orders where order_number like 'MIGT-%';"
         "commit;")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--keycloak-url", default="http://localhost:8180")
    p.add_argument("--v1-db", default=os.environ.get("V1_DB_URL", "postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact"))
    p.add_argument("--order-store", help="v1 store id for the test order history (a store mapped in sellers.json)")
    p.add_argument("--order-title", help="title of a product that store's v2 organisation already has (its review must land)")
    p.add_argument("--clean-only", action="store_true", help="remove the test users and MIGT- orders from v1 and stop")
    args = p.parse_args()
    local_only(args.keycloak_url, "--keycloak-url")
    local_only(args.v1_db, "--v1-db")

    kc = Keycloak(args.keycloak_url, *admin_login())
    realm = kc.call("GET", "")
    original_policy = realm.get("passwordPolicy") or ""
    idps = {i["alias"] for i in kc.call("GET", "/identity-provider/instances")}

    # Clean up the previous run (orders first, then Keycloak users, then their v1 profiles; addresses cascade).
    clear_orders(args.v1_db)
    for u in kc.call("GET", "/users?max=500&search=" + urllib.parse.quote(PREFIX)):
        if (u.get("email") or "").startswith(PREFIX):
            kc.call("DELETE", "/users/" + u["id"])
    psql(args.v1_db, "delete from profile.user_profiles where email like %s;" % q(PREFIX + "%"))
    if args.clean_only:
        OUT.unlink(missing_ok=True)
        print("removed the test users (%s...%s) and MIGT- orders from v1" % (PREFIX, DOMAIN))
        return

    seeded = []
    sql = ["begin;"]
    try:
        for c in CASES:
            email = PREFIX + c["case"] + DOMAIN
            if c.get("social") and c["social"] not in idps:
                print("skip %-10s v1 realm has no %s identity provider" % (c["case"], c["social"]))
                continue
            if c.get("hash"):
                kc.call("PUT", "", {"passwordPolicy": (original_policy + " and " if original_policy else "") + "hashAlgorithm(%s)" % c["hash"]})
            rep = {"username": email, "email": email, "firstName": c["first"], "lastName": c["last"],
                   "enabled": c.get("enabled", True), "emailVerified": c.get("verified", True), "attributes": c.get("attrs", {})}
            pw = None
            if not c.get("social"):
                pw = password(c.get("pw_extra", ""))
                rep["credentials"] = [{"type": "password", "value": pw, "temporary": False}]
            uid = kc.call("POST", "/users", rep)["location"].rsplit("/", 1)[1]
            if c.get("hash"):
                kc.call("PUT", "", {"passwordPolicy": original_policy})
            for role in c.get("roles", []):
                r = kc.call("GET", "/roles/" + urllib.parse.quote(role))
                kc.call("POST", "/users/%s/role-mappings/realm" % uid, [{"id": r["id"], "name": r["name"]}])
            if c.get("social"):
                kc.call("POST", "/users/%s/federated-identity/%s" % (uid, c["social"]),
                        {"identityProvider": c["social"], "userId": "migrate-test-" + uuid.uuid4().hex[:12], "userName": email})
            # v1 keeps the profile id equal to the Keycloak id; the import joins through keycloak_id either way.
            sql.append("insert into profile.user_profiles (id, keycloak_id, email, first_name, last_name, email_verified, role) "
                       "values (%s, %s, %s, %s, %s, %s, %s);" % (q(uid), q(uid), q(email), q(c["first"]), q(c["last"]),
                                                                 q(c.get("verified", True)), q("seller" if "seller" in c.get("roles", []) else "buyer")))
            for a in c.get("addresses", []):
                sql.append("insert into profile.addresses (id, user_id, label, line1, line2, city, state, postal_code, country_code, "
                           "phone, is_default) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);" % (
                               q(str(uuid.uuid4())), q(uid), q(a["label"]), q(a["line1"]), q(a.get("line2")), q(a["city"]),
                               q(a["state"]), q(a["postal_code"]), q(a["country_code"]),
                               q(a.get("phone")), q(a["is_default"])))
            seeded.append({"case": c["case"], "id": uid, "email": email, "password": pw, "expect": c["expect"], "why": c["why"]})
            print("made %-10s %s" % (c["case"], c["why"]))
    finally:
        if kc.call("GET", "").get("passwordPolicy", "") != original_policy:
            kc.call("PUT", "", {"passwordPolicy": original_policy})
    sql.append("commit;")
    psql(args.v1_db, "\n".join(sql))
    if args.order_store and args.order_title:
        made = seed_orders(args.v1_db, {u["case"]: u["id"] for u in seeded}, args.order_store, args.order_title)
        print("made %d v1 orders (MIGT-...) with reviews for the orders and reviews imports" % made)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(OUT, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(seeded, f, indent=2, ensure_ascii=False)
    print("%d test users in v1; passwords in %s" % (len(seeded), OUT))


if __name__ == "__main__":
    main()
