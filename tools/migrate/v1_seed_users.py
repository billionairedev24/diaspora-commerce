#!/usr/bin/env python3
"""Create test users in the LOCAL v1 stack (afrot/refined), one per case the v2 import has to handle.

Users are made through v1's own Keycloak admin API, so their password hashes are the ones Keycloak really writes (argon2
by default, PBKDF2 by switching the realm's hash policy for one user and back), and their profile and addresses go into v1's
user-profile tables the way v1 keeps them. Every test user's email is migrate-test+<case>@example.com; a re-run deletes the
previous ones first (in v1 only; the rehearsal clears them from v2).

Generated passwords go to .local/migrate/v1-test-users.json (git-ignored, 0600) for signin_check.py, never to the screen.
The Keycloak admin login is read from the running v1 container's environment. Local only: it refuses any non-local URL.

  v1_seed_users.py [--keycloak-url http://localhost:8180] [--v1-db postgresql://...@localhost:5433/afrotransact]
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

REALM = "afrotransact"
PREFIX = "migrate-test+"
DOMAIN = "@example.com"
OUT = Path(".local/migrate/v1-test-users.json")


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
    proc = subprocess.run(["psql", "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", url], input=sql, capture_output=True, text=True)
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


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--keycloak-url", default="http://localhost:8180")
    p.add_argument("--v1-db", default=os.environ.get("V1_DB_URL", "postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact"))
    args = p.parse_args()
    local_only(args.keycloak_url, "--keycloak-url")
    local_only(args.v1_db, "--v1-db")

    kc = Keycloak(args.keycloak_url, *admin_login())
    realm = kc.call("GET", "")
    original_policy = realm.get("passwordPolicy") or ""
    idps = {i["alias"] for i in kc.call("GET", "/identity-provider/instances")}

    # Clean up the previous run (Keycloak users, then their v1 profiles; addresses cascade).
    for u in kc.call("GET", "/users?max=500&search=" + urllib.parse.quote(PREFIX)):
        if (u.get("email") or "").startswith(PREFIX):
            kc.call("DELETE", "/users/" + u["id"])
    psql(args.v1_db, "delete from profile.user_profiles where email like %s;" % q(PREFIX + "%"))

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

    OUT.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(OUT, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(seeded, f, indent=2, ensure_ascii=False)
    print("%d test users in v1; passwords in %s" % (len(seeded), OUT))


if __name__ == "__main__":
    main()
