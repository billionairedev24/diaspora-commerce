#!/usr/bin/env python3
"""Seed the local (or dev) stack with the AfroTransact demo dataset — `make seed`.

    python3 tools/seed/seed.py                    # everything (idempotent: re-run any time)
    python3 tools/seed/seed.py --if-empty         # what is missing: everything on an empty catalog, else ops (make up)
    python3 tools/seed/seed.py --only ops          # operations: purchase orders, inventory, orders, dispatch, returns
    python3 tools/seed/seed.py --only products,content
    SEED_IMAGES_DIR=~/Pictures/demo python3 tools/seed/seed.py

Everything goes through the services' public APIs (catalog, offers, inventory, media, content, delivery-runs, seller,
bookings; for `ops` also retail, cart, orders, payments, fulfilment, tax-returns, trust-ops, geo), so events reach the
search indexer, buy boxes and availability like real traffic. `ops` checks out as the test customers, packs as the seller
and drives as the driver (tools/seed/README.md). The last step, `users`, signs in every local test user (identity creates
them on the local profile).

Photos: SEED_IMAGES_DIR (your files, named after product slugs or keywords) → cached downloads (.local/seed/images) →
Pexels (PEXELS_API_KEY) → Unsplash (UNSPLASH_ACCESS_KEY) → Wikimedia Commons (no key; CC0 / public domain / CC BY /
CC BY-SA only). Credits: .local/seed/ATTRIBUTION.md. SEED_OFFLINE=1 never downloads.

Service URLs: STACK=monolith (the default) uses core's single entry, CORE_URL/modules/<module> (:8120), and afrotransact-go
(:8200: media, geo, BFF flat; cart, search, carrier-gateway under /modules/<name>); STACK=services uses the per-service ports of
infra/local/PORTS.md. Every one is overridable (CATALOG_URL, OFFERS_URL, INVENTORY_URL, MEDIA_URL, CONTENT_URL,
DELIVERY_RUNS_URL, SELLER_URL, BOOKINGS_URL, SEARCH_URL; for ops ORDERS_URL, PAYMENTS_URL, RETAIL_URL, FULFILMENT_URL,
TRUST_OPS_URL, TAX_RETURNS_URL, CART_URL, GEO_URL). Auth: SEED_TOKEN, or SEED_CLIENT_ID / SEED_CLIENT_SECRET
(client credentials at AUTH_ISSUER_URL); none is needed locally, where services run with security off.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from collections.abc import Mapping
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))

from seedlib.http import ApiError
from seedlib.seeder import STEPS, Seeder, load_env

ROOT = Path(__file__).resolve().parents[2]


PRODUCTION_ENV_NAMES = ("prod", "production", "prd", "live", "uat", "staging", "stage", "trial")
# Variables other tools use to say which environment they run in; any of them naming production or UAT stops the seeder.
ENV_NAME_VARIABLES = ("APP_ENV", "ENVIRONMENT", "DEPLOY_ENV", "SPRING_PROFILES_ACTIVE", "ENV")
SEEDED_URL_VARIABLES = ("CATALOG_URL", "OFFERS_URL", "INVENTORY_URL", "MEDIA_URL", "CONTENT_URL", "DELIVERY_RUNS_URL",
                        "SELLER_URL", "BOOKINGS_URL", "SEARCH_URL", "ORDERS_URL", "PAYMENTS_URL", "RETAIL_URL",
                        "FULFILMENT_URL", "TRUST_OPS_URL", "TAX_RETURNS_URL", "CART_URL", "GEO_URL",
                        "CARRIER_GATEWAY_URL", "AUTH_ISSUER_URL", "SEED_TOKEN_URL", "BFF_URL", "CORE_URL")
LOCAL_HOSTS = ("localhost", "127.0.0.1", "::1", "host.docker.internal")
# Only the shared dev cluster's hosts may ever receive demo data (with SEED_ALLOW_REMOTE=1). The trial environment (test.) never does. Hosts are flat, one label below the zone
# (infra/cloudflare/hosts.json): dev.<zone> (storefront) and <role>-dev.<zone>. The apex, api., auth., uat, the 8-day trial (test, which runs
# the prod profile and must never get demo data) and every other name are treated as production.
DEMO_SUFFIXES = ("-dev.afrotransact.com",)
DEMO_HOSTS = ("dev.afrotransact.com",)
PLATFORM_DOMAIN = "afrotransact.com"

# UAT opt-in (owner decision, 2026-11): demo catalogue data (sellers, size charts, seller locations, products, home content,
# sponsored products) may be written to UAT, and only with both SEED_TARGET=uat and SEED_CONFIRM=UAT-DEMO-DATA. Then the
# environment name uat and UAT's own hosts (uat., <role>-uat.) are accepted; every other production name and host stays
# refused. Steps that create orders, payments, test users or touch dormant modules never run there.
UAT_CONFIRM = "UAT-DEMO-DATA"
UAT_HOSTS = ("uat.afrotransact.com",)
UAT_SUFFIXES = ("-uat.afrotransact.com",)
# No "ads": content's ad campaigns admit staff members only (PrincipalType.STAFF), never a service client, by design;
# sponsored products in UAT are made by hand in the staff console.
UAT_STEPS = ("sellers", "size-charts", "locations", "products", "content")


def url_host(url: str) -> str:
    """The lower-case host of an http(s) URL ('' when it has none)."""
    try:
        return (urlparse(url.strip()).hostname or "").lower().rstrip(".")
    except ValueError:
        return ""


def is_local_host(host: str) -> bool:
    return host in LOCAL_HOSTS or host.endswith(".localhost")


def is_production_host(host: str) -> bool:
    """A name under the platform domain that is not a dev or trial environment, so possibly production or UAT."""
    if host != PLATFORM_DOMAIN and not host.endswith("." + PLATFORM_DOMAIN):
        return False
    return host not in DEMO_HOSTS and not any(host.endswith(sub) for sub in DEMO_SUFFIXES)


def uat_opt_in(env: Mapping[str, str]) -> str | None:
    """None when no UAT run was asked for, "" when it was asked for correctly, else why the request is refused."""
    target = env.get("SEED_TARGET", "").strip().lower()
    if not target:
        return None
    if target != "uat":
        return f"SEED_TARGET={target!r}: only 'uat' can be named here; production is never seeded"
    if env.get("SEED_CONFIRM", "") != UAT_CONFIRM:
        return f"SEED_TARGET=uat needs SEED_CONFIRM={UAT_CONFIRM} (demo data in UAT is a deliberate step)"
    return ""


def is_uat_host(host: str) -> bool:
    return host in UAT_HOSTS or any(host.endswith(sub) for sub in UAT_SUFFIXES)


def target_problem(env: Mapping[str, str]) -> str | None:
    """Why this environment must not be seeded, or None. Demo sellers, products, orders, test users and demo home content
    (hero slides, tiles, banners, announcements) are for local and dev stacks, and for UAT only with the explicit opt-in
    (`uat_opt_in`): production and the trial environment are refused in every case, `SEED_ALLOW_REMOTE` or not."""
    uat = uat_opt_in(env)
    if uat:
        return uat
    uat_ok = uat == ""
    for name in ENV_NAME_VARIABLES:
        for part in re.split(r"[\s,;]+", env.get(name, "").lower()):
            if uat_ok and part == "uat":
                continue
            if part in PRODUCTION_ENV_NAMES:
                return f"refusing to run with {name}={env[name].strip()}: demo data is for local, dev and trial stacks only"
    remote = []
    for key in SEEDED_URL_VARIABLES:
        value = env.get(key, "").strip()
        if not value.lower().startswith(("http://", "https://")):
            continue
        host = url_host(value)
        if not host:
            return f"{key} is not a valid URL ({value!r}): refusing to seed"
        if uat_ok and is_uat_host(host):
            continue
        if is_production_host(host):
            return f"{key} points at {host}, a production or UAT name: demo data is never written there"
        if not is_local_host(host):
            if uat_ok:
                return f"{key} points at {host}: with SEED_TARGET=uat only this machine (a port-forward) and UAT's hosts are used"
            remote.append(key)
    if remote and env.get("SEED_ALLOW_REMOTE") != "1":
        return (", ".join(sorted(remote)) + " point away from this machine; set SEED_ALLOW_REMOTE=1 only for a dev or "
                "trial environment you mean to fill with demo data")
    return None


def guard_not_production() -> None:
    """The seeder writes demo sellers, products, orders, test users and demo home content: it must never run against production, UAT or trial."""
    problem = target_problem(os.environ)
    if problem:
        sys.exit("seed: " + problem)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--only", help=f"comma-separated steps: {','.join(STEPS)}")
    ap.add_argument("--skip", help="comma-separated steps to leave out")
    ap.add_argument("--if-empty", action="store_true",
                    help="seed only what is missing: everything on an empty catalog, else the ops step when its data "
                         "is missing")
    args = ap.parse_args(argv)
    guard_not_production()
    uat = uat_opt_in(os.environ) == ""
    allowed = UAT_STEPS if uat else STEPS
    steps = tuple(s.strip() for s in args.only.split(",")) if args.only else allowed
    if args.skip:
        steps = tuple(s for s in steps if s not in {x.strip() for x in args.skip.split(",")})
    unknown = [s for s in steps if s not in STEPS]
    if unknown:
        ap.error(f"unknown step(s) {unknown}; choose from {STEPS}")
    if uat:
        refused = [s for s in steps if s not in UAT_STEPS]
        if refused:
            ap.error(f"step(s) {refused} never run against UAT; choose from {UAT_STEPS}")
        if args.if_empty:
            ap.error("--if-empty is for local stacks (it may start the ops step); name the steps with --only")
        print(f"seed: UAT opt-in (SEED_TARGET=uat): steps {', '.join(steps)}", flush=True)
    seeder = Seeder(load_env(), ROOT, log=lambda m: print(m, flush=True))
    if args.if_empty:
        try:
            if not seeder.catalog_is_empty():
                lost = seeder.missing_products() if "products" in steps else []
                if lost:
                    print(f"seed: {len(lost)} demo product(s) are missing from the catalog ({', '.join(p.key for p in lost[:6])}"
                          f"{'...' if len(lost) > 6 else ''}): seeding them again (sellers, products, ads, ops)")
                    return seeder.run(tuple(s for s in ("sellers", "size-charts", "locations", "products", "ads", "ops") if s in steps))
                if "ops" in steps and seeder.ops_missing():
                    print("seed: the catalog has products but no operations data yet (purchase orders, orders, "
                          "dispatch): seeding it (--only ops)")
                    return seeder.run(("ops",))
                print("seed: the catalog and the operations data are there — skipped (make seed re-runs it; "
                      "SEED=0 turns it off)")
                return 0
        except ApiError as e:
            print(f"seed: services unreachable ({e}); skipped")
            return 0
    return seeder.run(steps)


if __name__ == "__main__":
    sys.exit(main())
