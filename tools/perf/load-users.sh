#!/usr/bin/env bash
# Create (or switch off) load-test shopper accounts in UAT. It writes to the UAT database directly: no sign-up emails.
#
#   export UAT_PG='host=... port=... user=<admin> sslmode=require'   # the UAT Postgres (EXTERNAL_PG_*), WITHOUT dbname
#   export PGPASSWORD=...                                            # its password; never commit it
#   TEMPLATE_EMAIL=you+load@example.com CONFIRM=UAT tools/perf/load-users.sh create
#   CONFIRM=UAT tools/perf/load-users.sh disable
#
#   COUNT=10000 (1 to 99999)   LOAD_DOMAIN=loadtest.afrotransact.test
# Every account gets the TEMPLATE account's password and default address.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
ACTION="${1:-}"
COUNT="${COUNT:-10000}"
DOMAIN="${LOAD_DOMAIN:-loadtest.afrotransact.test}"
[[ "$ACTION" == create || "$ACTION" == disable ]] || { echo "usage: load-users.sh create|disable" >&2; exit 2; }
[[ "${CONFIRM:-}" == UAT ]] || { echo "This writes to the database. Check UAT_PG points at UAT, then add CONFIRM=UAT." >&2; exit 2; }
[[ -n "${UAT_PG:-}" ]] || { echo "Set UAT_PG (see the top of this file)." >&2; exit 2; }
[[ "$UAT_PG" != *prod* && "$UAT_PG" != *dbname=* ]] || { echo "UAT_PG must not name prod or a database." >&2; exit 2; }
[[ "$COUNT" =~ ^[0-9]{1,5}$ && "$COUNT" -ge 1 ]] || { echo "COUNT must be 1 to 99999" >&2; exit 2; }
# Only the reserved .test ending: these addresses can never belong to a real person.
[[ "$DOMAIN" =~ ^[a-z0-9.-]+\.test$ ]] || { echo "LOAD_DOMAIN must end in .test" >&2; exit 2; }
command -v psql >/dev/null || { echo "psql not found: brew install libpq && brew link --force libpq" >&2; exit 2; }

if [[ "$ACTION" == disable ]]; then
  psql "$UAT_PG dbname=core" -q -v domain="$DOMAIN" -f "$ROOT/users/disable.sql"
  echo "Load-test accounts switched off."
  exit 0
fi
[[ -n "${TEMPLATE_EMAIL:-}" ]] || { echo "Set TEMPLATE_EMAIL to the test customer to copy." >&2; exit 2; }
echo "==> blocking notification mail to the $COUNT addresses"
psql "$UAT_PG dbname=go" -q -v count="$COUNT" -v domain="$DOMAIN" -f "$ROOT/users/suppress.sql"
echo "==> creating accounts load00001..@$DOMAIN"
psql "$UAT_PG dbname=core" -q -v template="$TEMPLATE_EMAIL" -v count="$COUNT" -v domain="$DOMAIN" -f "$ROOT/users/create.sql"
