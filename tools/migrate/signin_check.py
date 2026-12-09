#!/usr/bin/env python3
"""Sign in to v2 as every v1 test user, through identity's real hosted sign-in page, and check each outcome.

Reads .local/migrate/v1-test-users.json (written by v1_seed_users.py) and, for each user, opens /login, posts the email and
the password they had in v1, and reads where identity sends them: anywhere but /login?error means the migrated password
was accepted (a staff account may land on the MFA step, which is past the password). A disabled account must be refused;
a social-only account has no password to try and is only listed. Prints no password. Local only.

  signin_check.py [--identity-url http://localhost:8120]      exit 0 = every user behaved as expected
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

USERS = Path(".local/migrate/v1-test-users.json")
CSRF = re.compile(r'name="_csrf"\s+value="([^"]+)"|value="([^"]+)"\s+name="_csrf"')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def sign_in(base: str, email: str, password: str) -> str:
    """Where identity redirects after the password step (the Location header)."""
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), NoRedirect())
    with opener.open(base + "/login", timeout=30) as res:
        page = res.read().decode(errors="replace")
    m = CSRF.search(page)
    if not m:
        sys.exit("no CSRF token on %s/login: is identity (core) running?" % base)
    body = urllib.parse.urlencode({"username": email, "password": password, "_csrf": m.group(1) or m.group(2)}).encode()
    req = urllib.request.Request(base + "/login", data=body, method="POST",
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with opener.open(req, timeout=30) as res:
            return res.headers.get("Location") or "(%d, no redirect)" % res.status
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):
            return e.headers.get("Location") or ""
        return "(%d)" % e.code


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--identity-url", default="http://localhost:8120")
    args = p.parse_args()
    host = urllib.parse.urlsplit(args.identity_url).hostname or ""
    if host not in ("localhost", "127.0.0.1", "::1"):
        sys.exit("--identity-url must be local: test users are only seeded locally")
    if not USERS.exists():
        sys.exit("%s not found: run v1_seed_users.py first" % USERS)
    users = json.loads(USERS.read_text())
    failures = 0
    for u in users:
        if u["expect"] == "no-password":
            print("ok    %-10s social-only, no password to try (verify checks the Google link)" % u["case"])
            continue
        where = sign_in(args.identity_url.rstrip("/"), u["email"], u["password"])
        accepted = "/login?error" not in where and not where.startswith("(")
        ok = accepted if u["expect"] == "signs-in" else not accepted
        failures += 0 if ok else 1
        print("%-5s %-10s %s -> %s" % ("ok" if ok else "FAIL", u["case"], "accepted" if accepted else "refused", where))
    print("%d of %d behaved as expected" % (len(users) - failures, len(users)))
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
