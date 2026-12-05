#!/usr/bin/env python3
"""Copy Keycloak users into the identity service so nobody has to reset a password or sign up again.

Builds the whole profile identity needs, not just the login row: the account (names, email, phone), the default
customer role every sign-up gets, roles mapped from Keycloak roles (--role-map), org memberships (--memberships) and
social links. Keeps the Keycloak user id (it becomes the token `sub` and the key every service already stores), the email and its
verified flag, name, phone, enabled flag, the password hash (verified by identity as `{kc-pbkdf2-*}`; see
KeycloakPbkdf2PasswordEncoder), and social links (Google, Apple, Facebook). Uses the `psql` CLI, no Python DB driver.

  keycloak_to_identity.py report  --keycloak "$KC_DB_URL"                       # counts and what would be skipped
  keycloak_to_identity.py sql     --keycloak "$KC_DB_URL" > import.sql          # review the SQL, run it yourself
  keycloak_to_identity.py apply   --keycloak "$KC_DB_URL" --identity "$ID_DB_URL" \
        [--role-map roles.json] [--memberships memberships.json]
  keycloak_to_identity.py verify  --keycloak "$KC_DB_URL" --identity "$ID_DB_URL"   # what landed, user by user

  roles.json         {"kc-realm-role": "identity.role_key", ...}       e.g. {"seller-admin": "seller.admin"}
  memberships.json   {"<user id>": [{"orgId": "<uuid>", "role": "seller.owner"}]}   organisations must already exist
                     in identity (they arrive from seller-service approval events); rows for missing ones are skipped

Addresses come along from v1's user-profile schema in the same database (`profile.addresses`, joined to the Keycloak user
through `profile.user_profiles.keycloak_id`; --no-addresses leaves them out). v2 needs a full name, a postal code and an
E.164 phone on every address and keeps states as codes: the name is the account's, US phones and state names are
converted, and an address that cannot be (no postal code, a field longer than v2 keeps) is skipped and reported, never cut.
With --verify-addresses <geo URL> every US address is checked with Google through v2's geo service (POST
/v1/addresses/validate, the check the storefront runs): a confirmed address is stored as Google standardized it, with its
coordinates, and marked verified; one Google cannot find, or that could not be checked, moves as v1 had it, unverified,
and is listed (the customer is asked to confirm it at checkout).

Safe to run again (delta before cutover): a user is inserted once; a still-Keycloak password hash is refreshed so a
password changed in Keycloak meanwhile carries over; a password already changed in identity is never overwritten.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime, timezone

ALGORITHMS = {"pbkdf2": "sha1", "pbkdf2-sha256": "sha256", "pbkdf2-sha512": "sha512"}
PROVIDERS = {"google": "google", "apple": "apple", "facebook": "facebook"}
E164 = re.compile(r"^\+[1-9]\d{6,14}$")
CUSTOMER_ROLE = "account.customer"
# Hashes still in a Keycloak format: a re-run refreshes them (the user changed their password in Keycloak since), never a
# hash identity wrote itself ({bcrypt}: the user changed it in v2).
KEYCLOAK_HASH_SQL = "(user_account.password_hash is null or user_account.password_hash like '{kc-pbkdf2-%' or user_account.password_hash like '{argon2}%')"
PHONE_ATTRS = ("phoneNumber", "phone_number", "phone", "mobile")

EXPORT_SQL = """
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select u.id, u.email, u.email_verified, u.enabled, u.first_name, u.last_name, u.created_timestamp,
         (select c.secret_data from credential c where c.user_id = u.id and c.type = 'password'
            order by c.priority limit 1) as secret_data,
         (select c.credential_data from credential c where c.user_id = u.id and c.type = 'password'
            order by c.priority limit 1) as credential_data,
         (select coalesce(json_object_agg(a.name, a.value), '{}'::json) from user_attribute a
            where a.user_id = u.id and a.name in ('phoneNumber','phone_number','phone','mobile')) as attrs,
         (select coalesce(json_agg(r.name), '[]'::json) from user_role_mapping m
            join keycloak_role r on r.id = m.role_id where m.user_id = u.id) as roles,
         (select coalesce(json_agg(json_build_object('provider', f.identity_provider, 'subject', f.federated_user_id,
                                                      'email', f.federated_username)), '[]'::json)
            from federated_identity f where f.user_id = u.id) as links
  from user_entity u
  where u.service_account_client_link is null and u.realm_id = (select id from realm where name = '%s')
) t
"""

ADDRESS_SQL = """
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select a.id, p.keycloak_id as user_id, a.label, a.line1, a.line2, a.city, a.state, a.postal_code, a.country_code,
         a.phone, a.lat, a.lng, coalesce(a.is_default, false) as is_default, a.created_at, a.updated_at
  from %(schema)s.addresses a join %(schema)s.user_profiles p on p.id = a.user_id
  order by p.keycloak_id, a.is_default desc nulls last, a.updated_at desc nulls last, a.id
) t
"""

US_STATES = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA", "colorado": "CO",
    "connecticut": "CT", "delaware": "DE", "district of columbia": "DC", "florida": "FL", "georgia": "GA", "hawaii": "HI",
    "idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY", "louisiana": "LA",
    "maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS",
    "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ",
    "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK",
    "oregon": "OR", "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD",
    "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA", "washington": "WA",
    "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY", "puerto rico": "PR"}
# customer_address column sizes (identity V3__address_book.sql)
ADDRESS_LIMITS = {"label": 30, "line1": 120, "line2": 60, "city": 60, "state": 10, "postal_code": 12}


@dataclass
class Address:
    id: str
    user_id: str
    label: str | None
    full_name: str
    phone: str | None
    line1: str
    line2: str | None
    city: str
    state: str | None
    postal_code: str
    country: str
    latitude: float | None
    longitude: float | None
    is_default: bool
    created_at: str
    updated_at: str
    verified: bool = False
    check: str = "not checked"  # verified | not found | not checked (why)


@dataclass
class Account:
    id: str
    first_name: str
    last_name: str
    email: str
    email_verified: bool
    phone: str | None
    password_hash: str | None
    enabled: bool
    created_at: str
    links: list[tuple[str, str, str | None]] = field(default_factory=list)
    roles: list[str] = field(default_factory=lambda: [CUSTOMER_ROLE])
    unmapped_roles: list[str] = field(default_factory=list)
    memberships: list[tuple[str, str]] = field(default_factory=list)


@dataclass
class Skipped:
    id: str
    reason: str


def _param(cd: dict, name: str, default: str) -> str:
    """One of Keycloak's `additionalParameters`, which it stores as single-element lists."""
    v = (cd.get("additionalParameters") or {}).get(name, default)
    return str(v[0]) if isinstance(v, list) and v else str(v if v is not None else default)


def _argon2_phc(cd: dict, salt: str, value: str) -> str:
    """Keycloak's argon2 credential as the standard PHC string Spring's Argon2PasswordEncoder reads.

    Keycloak keeps the parameters apart from the hash and pads its base64; the PHC form inlines the parameters and
    is unpadded, so the padding is stripped here or the encoder rejects the string.
    """
    variant = {"id": "argon2id", "i": "argon2i", "d": "argon2d"}.get(_param(cd, "type", "id"), "argon2id")
    # Keycloak writes the argon2 version in dotted hex ("1.3"); the PHC form wants it decimal (19).
    version = {"1.3": 19, "1.0": 16}.get(_param(cd, "version", "1.3"), 19)
    return "$%s$v=%d$m=%s,t=%d,p=%s$%s$%s" % (
        variant, version, _param(cd, "memory", "7168"), cd["hashIterations"], _param(cd, "parallelism", "1"),
        salt.rstrip("="), value.rstrip("="))


def password_hash(secret_data: str | dict | None, credential_data: str | dict | None) -> str | None:
    """The hash as identity stores it: `{kc-pbkdf2-*}iterations$salt$key`, `{argon2}$argon2id$…`, or None."""
    if not secret_data or not credential_data:
        return None
    sd = json.loads(secret_data) if isinstance(secret_data, str) else secret_data
    cd = json.loads(credential_data) if isinstance(credential_data, str) else credential_data
    raw_alg = str(cd.get("algorithm", "")).lower()
    alg = ALGORITHMS.get(raw_alg)
    iterations, salt, value = cd.get("hashIterations"), sd.get("salt"), sd.get("value")
    if (not alg and raw_alg != "argon2") or not isinstance(iterations, int) or iterations < 1 or not salt or not value:
        return None
    try:  # both must be valid base64
        base64.b64decode(salt, validate=True)
        base64.b64decode(value, validate=True)
    except ValueError:
        return None
    if raw_alg == "argon2":
        return "{argon2}" + _argon2_phc(cd, salt, value)
    return "{kc-pbkdf2-%s}%d$%s$%s" % (alg, iterations, salt, value)


def phone_of(attrs: dict | None) -> str | None:
    for name in PHONE_ATTRS:
        raw = (attrs or {}).get(name)
        if raw:
            digits = "+" + re.sub(r"\D", "", raw) if raw.strip().startswith("+") else None
            if digits and E164.match(digits):
                return digits
    return None


def roles_of(kc_roles: list[str] | None, role_map: dict[str, str]) -> tuple[list[str], list[str]]:
    """Every account is a customer; mapped Keycloak roles add to that. Returns (identity roles, unmapped names)."""
    roles = [CUSTOMER_ROLE]
    unmapped = []
    for name in kc_roles or []:
        key = role_map.get(name)
        if key:
            if key not in roles:
                roles.append(key)
        elif not name.startswith(("default-roles-", "offline_access", "uma_authorization")):
            unmapped.append(name)
    return roles, unmapped


def convert(row: dict, role_map: dict[str, str] | None = None, memberships: dict | None = None) -> Account | Skipped:
    email = (row.get("email") or "").strip()
    if not email or "@" not in email:
        return Skipped(row["id"], "no email address")
    local = email.split("@", 1)[0]
    created = datetime.fromtimestamp((row.get("created_timestamp") or 0) / 1000, tz=timezone.utc)
    links = [(PROVIDERS[l["provider"].lower()], l["subject"], l.get("email"))
             for l in (row.get("links") or []) if l.get("provider", "").lower() in PROVIDERS and l.get("subject")]
    roles, unmapped = roles_of(row.get("roles"), role_map or {})
    member = [(m["orgId"], m["role"]) for m in (memberships or {}).get(row["id"], [])]
    return Account(
        roles=roles, unmapped_roles=unmapped, memberships=member,
        id=row["id"], first_name=(row.get("first_name") or local)[:80], last_name=(row.get("last_name") or "")[:80],
        email=email[:254], email_verified=bool(row.get("email_verified")), phone=phone_of(row.get("attrs")),
        password_hash=password_hash(row.get("secret_data"), row.get("credential_data")),
        enabled=bool(row.get("enabled", True)), created_at=created.isoformat(), links=links)


def address_phone(raw: str | None, country: str) -> str | None:
    """E.164 as v2 stores it: a +number as is, a 10-digit (or 1 + 10-digit) number in the US as +1; otherwise None."""
    if not raw or not raw.strip():
        return None
    digits = re.sub(r"\D", "", raw)
    if raw.strip().startswith("+"):
        e164 = "+" + digits
    elif country == "US" and len(digits) == 10:
        e164 = "+1" + digits
    elif country == "US" and len(digits) == 11 and digits.startswith("1"):
        e164 = "+" + digits
    else:
        return None
    return e164 if E164.match(e164) else None


def address_state(raw: str | None, country: str) -> str | None:
    if not raw or not raw.strip():
        return None
    v = raw.strip()
    if country == "US":
        return US_STATES.get(v.lower(), v.upper())
    return v.upper()


def convert_address(row: dict, accounts: dict[str, Account]) -> Address | Skipped:
    """One v1 address as a v2 customer_address, or why it cannot move. Nothing is shortened: v2's limits are smaller than
    v1's, and a cut street or postal code would send a parcel to the wrong door."""
    owner = accounts.get(str(row.get("user_id") or ""))
    label = "address %s" % row["id"]
    if owner is None:
        return Skipped(label, "its owner is not imported (no Keycloak user, or the user was skipped)")
    country = (row.get("country_code") or "").strip().upper()
    if len(country) != 2:
        return Skipped(label, "country %r is not a 2-letter code" % row.get("country_code"))
    fields = {"label": (row.get("label") or "").strip() or None, "line1": (row.get("line1") or "").strip(),
              "line2": (row.get("line2") or "").strip() or None, "city": (row.get("city") or "").strip(),
              "state": address_state(row.get("state"), country), "postal_code": (row.get("postal_code") or "").strip()}
    for name in ("line1", "city", "postal_code"):
        if not fields[name]:
            return Skipped(label, "no %s (v2 requires it)" % name.replace("_", " "))
    for name, limit in ADDRESS_LIMITS.items():
        if fields[name] and len(fields[name]) > limit:
            return Skipped(label, "%s is %d characters, v2 keeps %d: shorten it by hand" % (name.replace("_", " "), len(fields[name]), limit))
    phone = address_phone(row.get("phone"), country) or owner.phone
    full_name = ("%s %s" % (owner.first_name, owner.last_name)).strip()[:100] or owner.email.split("@", 1)[0]
    now = datetime.now(timezone.utc).isoformat()
    lat, lng = row.get("lat"), row.get("lng")
    return Address(id=row["id"], user_id=owner.id, label=fields["label"], full_name=full_name, phone=phone,
                   line1=fields["line1"], line2=fields["line2"], city=fields["city"], state=fields["state"],
                   postal_code=fields["postal_code"], country=country,
                   latitude=float(lat) if lat is not None else None, longitude=float(lng) if lng is not None else None,
                   is_default=bool(row.get("is_default")), created_at=row.get("created_at") or now,
                   updated_at=row.get("updated_at") or row.get("created_at") or now)


def convert_addresses(rows: list[dict], accounts: list[Account]) -> tuple[list[Address], list[Skipped]]:
    """v2 allows one default address per user: the first default per user wins (rows come default first, newest first)."""
    by_id = {a.id: a for a in accounts}
    out: list[Address] = []
    skipped: list[Skipped] = []
    has_default: set[str] = set()
    for r in rows:
        a = convert_address(r, by_id)
        if isinstance(a, Skipped):
            skipped.append(a)
            continue
        if a.is_default:
            if a.user_id in has_default:
                a.is_default = False
            has_default.add(a.user_id)
        out.append(a)
    return out, skipped


def geo_validate(base: str, d: Address) -> dict:
    """geo's answer for one address: {"status": VALID|NOT_FOUND|..., "standardized": {...}, "messages": [...]}."""
    body = json.dumps({"line1": d.line1, "line2": d.line2 or "", "city": d.city, "state": d.state or "",
                       "postalCode": d.postal_code, "country": d.country}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/v1/addresses/validate", data=body, method="POST",
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as res:
        return json.loads(res.read())


def verify_address(d: Address, validate) -> None:
    """Marks d verified, in Google's standard form, only when Google confirmed it with coordinates. geo answers VALID
    without coordinates when it could not ask Google; that is "not checked", never verified."""
    if d.country != "US":
        d.check = "not checked (outside the US)"
        return
    try:
        v = validate(d)
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        d.check = "not checked (geo: %s)" % getattr(e, "reason", e)
        return
    status, std = str(v.get("status", "")), v.get("standardized") or {}
    if status == "NOT_FOUND":
        d.check = "not found"
        return
    if status != "VALID" or not (std.get("lat") or std.get("lon")) or not std.get("line1") or not std.get("postalCode"):
        d.check = "not checked (geo answered %s without coordinates)" % (status or "nothing")
        return
    fields = {"line1": std["line1"], "line2": std.get("line2") or d.line2, "city": std.get("city") or d.city,
              "state": std.get("state") or d.state, "postal_code": std["postalCode"]}
    if any(fields[k] and len(fields[k]) > lim for k, lim in ADDRESS_LIMITS.items() if k in fields):
        d.check = "not checked (Google's form is longer than v2 keeps)"
        return
    d.line1, d.line2, d.city, d.state, d.postal_code = fields["line1"], fields["line2"], fields["city"], fields["state"], fields["postal_code"]
    d.latitude, d.longitude = float(std.get("lat") or 0), float(std.get("lon") or 0)
    d.verified, d.check = True, "verified"


def q(v: str | None) -> str:
    return "null" if v is None else "'" + v.replace("'", "''") + "'"


def b(v: bool) -> str:
    return "true" if v else "false"


def n(v: float | None) -> str:
    return "null" if v is None else repr(float(v))


def statements(accounts: list[Account], addresses: list[Address] | None = None) -> list[str]:
    out = ["begin;"]
    for a in accounts:
        out.append(
            "insert into user_account (id, first_name, last_name, email, email_verified, phone_e164, password_hash, enabled, "
            "created_at, updated_at, version) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, now(), 0) "
            "on conflict (id) do update set email_verified = user_account.email_verified or excluded.email_verified, "
            "password_hash = case when %s then excluded.password_hash else user_account.password_hash end, updated_at = now() "
            "where %s or not user_account.email_verified;"
            % (q(a.id) + "::uuid", q(a.first_name), q(a.last_name), q(a.email), b(a.email_verified), q(a.phone),
               q(a.password_hash), b(a.enabled), q(a.created_at) + "::timestamptz", KEYCLOAK_HASH_SQL, KEYCLOAK_HASH_SQL))
        for role in a.roles:
            out.append("insert into user_role (user_id, role_key, granted_by) select %s::uuid, %s, 'keycloak-import' "
                       "where exists (select 1 from role where key = %s) on conflict do nothing;" % (q(a.id), q(role), q(role)))
        for org, role in a.memberships:
            out.append("insert into org_membership (org_id, user_id, role_key) select %s::uuid, %s::uuid, %s "
                       "where exists (select 1 from organization where id = %s::uuid) and exists (select 1 from role where key = %s) "
                       "on conflict do nothing;" % (q(org), q(a.id), q(role), q(org), q(role)))
        for provider, subject, mail in a.links:
            out.append("insert into federated_identity (provider, subject, user_id, email, linked_at) values (%s, %s, %s::uuid, %s, now()) "
                       "on conflict do nothing;" % (q(provider), q(subject), q(a.id), q(mail)))
    for d in addresses or []:
        # Inserted once; an address the customer has since edited or removed in v2 is left alone. A re-run only upgrades an
        # unverified copy nobody has touched since the import (same updated_at) to the Google-verified form. The default is
        # set only while the customer has none in v2, so a re-run never moves it.
        out.append(
            "insert into customer_address (id, user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, "
            "latitude, longitude, verified, is_default, created_at, updated_at) select %s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s, "
            "%s, %s, %s, %s and not exists (select 1 from customer_address x where x.user_id = %s::uuid and x.is_default), "
            "%s::timestamptz, %s::timestamptz on conflict (id) do update set line1 = excluded.line1, line2 = excluded.line2, "
            "city = excluded.city, state = excluded.state, postal_code = excluded.postal_code, latitude = excluded.latitude, "
            "longitude = excluded.longitude, verified = true where excluded.verified and not customer_address.verified "
            "and customer_address.updated_at = excluded.updated_at;"
            % (q(d.id), q(d.user_id), q(d.label), q(d.full_name), q(d.phone), q(d.line1), q(d.line2), q(d.city), q(d.state),
               q(d.postal_code), q(d.country), n(d.latitude), n(d.longitude), b(d.verified), b(d.is_default), q(d.user_id),
               q(str(d.created_at)), q(str(d.updated_at))))
    out.append("commit;")
    return out


def read_json(path: str | None) -> dict:
    return json.load(open(path)) if path else {}


def query_json(url: str, sql: str, what: str):
    proc = subprocess.run(["psql", "-X", "-A", "-t", url, "-c", sql], capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (%s) failed: %s" % (what, proc.stderr.strip()))
    return json.loads(proc.stdout)


def taken_in_identity(url: str, accounts: list[Account]) -> dict[str, str]:
    """lower(email) -> id of v2 accounts that already hold one of these emails under ANOTHER id (a test sign-up on a
    test environment; production v2 has no accounts before the import). identity keeps one account per email, so the v1
    user is skipped and listed, and the v2 account is left as it is."""
    if not accounts:
        return {}
    emails = ",".join(q(a.email.lower()) for a in accounts)
    rows = query_json(url, "select coalesce(json_object_agg(lower(email), id::text), '{}'::json) from user_account "
                           "where lower(email) = any(array[%s])" % emails, "identity")
    by_id = {a.id for a in accounts}
    return {e: i for e, i in rows.items() if i not in by_id}


def drop_taken(accounts: list[Account], skipped: list[Skipped], taken: dict[str, str]) -> list[Account]:
    kept = []
    for a in accounts:
        other = taken.get(a.email.lower())
        if other:
            skipped.append(Skipped(a.id, "email already belongs to v2 account %s, left as it is (a test sign-up; not expected in production)" % other))
        else:
            kept.append(a)
    return kept


def load_addresses(args, accounts: list[Account]) -> tuple[list[Address], list[Skipped]]:
    if args.no_addresses:
        return [], []
    schema = args.profile_schema
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", schema):
        sys.exit("--profile-schema must be a plain schema name")
    addresses, skipped = convert_addresses(query_json(args.keycloak, ADDRESS_SQL % {"schema": schema}, "v1 addresses"), accounts)
    if args.verify_addresses:
        for d in addresses:
            verify_address(d, lambda a: geo_validate(args.verify_addresses, a))
    return addresses, skipped


def load(args) -> tuple[list[Account], list[Skipped]]:
    role_map, memberships = read_json(args.role_map), read_json(args.memberships)
    rows = query_json(args.keycloak, EXPORT_SQL % args.realm.replace("'", "''"), "keycloak")
    accounts: list[Account] = []
    skipped: list[Skipped] = []
    seen: dict[str, str] = {}
    for row in rows:
        r = convert(row, role_map, memberships)
        if isinstance(r, Skipped):
            skipped.append(r)
            continue
        key = r.email.lower()
        if key in seen:  # identity keeps one account per email
            skipped.append(Skipped(r.id, "email %s already belongs to %s" % (r.email, seen[key])))
            continue
        seen[key] = r.id
        accounts.append(r)
    return accounts, skipped


def report(accounts: list[Account], skipped: list[Skipped], addresses: list[Address] | None = None,
           skipped_addresses: list[Skipped] | None = None) -> str:
    no_pw = [a for a in accounts if not a.password_hash]
    lines = [
        "users to import:            %d" % len(accounts),
        "  with a portable password: %d" % (len(accounts) - len(no_pw)),
        "  social-only / no password:%d (sign in with their provider, or use Forgot password)" % len(no_pw),
        "  with a social link:       %d" % sum(1 for a in accounts if a.links),
        "  with staff/seller/provider roles: %d" % sum(1 for a in accounts if len(a.roles) > 1),
        "  with an org membership:   %d" % sum(1 for a in accounts if a.memberships),
        "  email not verified:       %d" % sum(1 for a in accounts if not a.email_verified),
        "  disabled:                 %d" % sum(1 for a in accounts if not a.enabled),
        "skipped:                    %d" % len(skipped)]
    lines += ["  %s: %s" % (s.id, s.reason) for s in skipped]
    if addresses is not None:
        lines.append("addresses to import:        %d" % len(addresses))
        lines.append("  without a phone:          %d (v2 asks for one at the next checkout)" % sum(1 for d in addresses if not d.phone))
        lines.append("  verified by Google:       %d" % sum(1 for d in addresses if d.verified))
        unverified = [d for d in addresses if not d.verified]
        lines.append("  not verified:             %d (moved as v1 had them; confirmed at checkout)" % len(unverified))
        lines += ["    address %s: %s" % (d.id, d.check) for d in unverified]
        lines.append("addresses skipped:          %d" % len(skipped_addresses or []))
        lines += ["  %s: %s" % (s.id, s.reason) for s in skipped_addresses or []]
    unmapped = sorted({r for a in accounts for r in a.unmapped_roles})
    if unmapped:
        lines.append("Keycloak roles with no mapping (add them to --role-map or ignore): " + ", ".join(unmapped))
    return "\n".join(lines)


VERIFY_SQL = """
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select u.id::text, u.email, u.email_verified, u.enabled, u.password_hash is not null as has_password,
         split_part(substr(u.password_hash, 2), '}', 1) as hash_format,
         (select coalesce(json_agg(r.role_key order by r.role_key), '[]'::json) from user_role r where r.user_id = u.id) as roles,
         (select count(*) from federated_identity f where f.user_id = u.id) as links,
         (select count(*) from customer_address c where c.user_id = u.id) as addresses,
         (select count(*) from customer_address c where c.user_id = u.id and c.verified) as verified_addresses
  from user_account u where u.id = any(array[%s]::uuid[])
) t
"""


def verify(args, accounts: list[Account], addresses: list[Address]) -> int:
    """Reads back every account and address the import should have written and lists each difference. 0 = all landed."""
    if not accounts:
        print("nothing to verify: no account to import")
        return 0
    ids = ",".join(q(a.id) for a in accounts)
    landed = {r["id"]: r for r in query_json(args.identity, VERIFY_SQL % ids, "identity")}
    want_addresses: dict[str, int] = {}
    want_verified: dict[str, int] = {}
    for d in addresses:
        want_addresses[d.user_id] = want_addresses.get(d.user_id, 0) + 1
        want_verified[d.user_id] = want_verified.get(d.user_id, 0) + (1 if d.verified else 0)
    problems: list[str] = []
    for a in accounts:
        r = landed.get(a.id)
        if r is None:
            problems.append("%s %s: not in identity" % (a.id, a.email))
            continue
        if r["email"].lower() != a.email.lower():
            problems.append("%s: email %s, expected %s" % (a.id, r["email"], a.email))
        if bool(a.password_hash) != r["has_password"]:
            problems.append("%s %s: password %s in identity, %s in Keycloak" % (
                a.id, a.email, "present" if r["has_password"] else "missing", "present" if a.password_hash else "none"))
        missing = [k for k in a.roles if k not in r["roles"]]
        if missing:
            problems.append("%s %s: roles missing %s (is the role key defined in identity?)" % (a.id, a.email, ", ".join(missing)))
        if r["links"] < len(a.links):
            problems.append("%s %s: %d social links, expected %d" % (a.id, a.email, r["links"], len(a.links)))
        if r["addresses"] < want_addresses.get(a.id, 0):
            problems.append("%s %s: %d addresses, expected %d" % (a.id, a.email, r["addresses"], want_addresses.get(a.id, 0)))
        if r["verified_addresses"] < want_verified.get(a.id, 0):
            problems.append("%s %s: %d verified addresses, expected %d" % (a.id, a.email, r["verified_addresses"], want_verified.get(a.id, 0)))
    formats: dict[str, int] = {}
    for r in landed.values():
        key = r["hash_format"] or "(no password)"
        formats[key] = formats.get(key, 0) + 1
    print("accounts in identity:       %d of %d" % (len(landed), len(accounts)))
    print("password formats:           " + ", ".join("%s %d" % kv for kv in sorted(formats.items())))
    print("addresses in identity:      %d of %d" % (sum(min(r["addresses"], want_addresses.get(i, 0)) for i, r in landed.items()), len(addresses)))
    print("  verified:                 %d of %d" % (sum(min(r["verified_addresses"], want_verified.get(i, 0)) for i, r in landed.items()),
                                                    sum(want_verified.values())))
    print("problems:                   %d" % len(problems))
    for p in problems:
        print("  " + p)
    return 1 if problems else 0


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["report", "sql", "apply", "verify"])
    p.add_argument("--keycloak", required=True, help="Keycloak database URL (read only user is enough)")
    p.add_argument("--identity", help="identity database URL (apply, verify; with report, also lists emails v2 already has)")
    p.add_argument("--realm", default="afrotransact")
    p.add_argument("--role-map", help="JSON: Keycloak realm role name -> identity role key")
    p.add_argument("--memberships", help="JSON: user id -> [{orgId, role}] (organisations must exist in identity)")
    p.add_argument("--profile-schema", default="profile", help="v1 user-profile schema holding user_profiles and addresses")
    p.add_argument("--no-addresses", action="store_true", help="import accounts only")
    p.add_argument("--verify-addresses", metavar="GEO_URL", help="check every US address with Google through v2's geo service")
    args = p.parse_args()
    accounts, skipped = load(args)
    if args.identity:  # report with --identity previews these too
        accounts = drop_taken(accounts, skipped, taken_in_identity(args.identity, accounts))
    addresses, skipped_addresses = load_addresses(args, accounts)
    shown_addresses = None if args.no_addresses else addresses
    if args.command == "report":
        print(report(accounts, skipped, shown_addresses, skipped_addresses))
        return
    if args.command == "verify":
        if not args.identity:
            sys.exit("--identity is required for verify")
        sys.exit(verify(args, accounts, addresses))
    sql = "\n".join(statements(accounts, addresses))
    if args.command == "sql":
        print(sql)
        return
    if not args.identity:
        sys.exit("--identity is required for apply")
    proc = subprocess.run(["psql", "-X", "-v", "ON_ERROR_STOP=1", args.identity], input=sql, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("psql (identity) failed, nothing was imported: " + proc.stderr.strip())
    print(report(accounts, skipped, shown_addresses, skipped_addresses))


if __name__ == "__main__":
    main()
