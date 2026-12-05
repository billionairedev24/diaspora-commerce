#!/usr/bin/env bash
# Users migration rehearsal, v1 -> v2, end to end on this machine (docs/runbooks/v1-to-v2-migration.md, "Local rehearsal").
#
#   tools/migrate/rehearse.sh            seed v1 test users, import every v1 user into v2, verify, sign in as each test user
#   tools/migrate/rehearse.sh --no-seed  same against whatever v1 holds now (e.g. a restored UAT copy)
#
# Needs v1 up (tools/migrate/v1-local.sh up) and v2 up (make up). Writes the report, the reviewed SQL and the verify output
# to .local/migrate/ (git-ignored). Only local databases: the URLs below are checked.
#   V1_DB_URL            v1 database           default postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact
#   V2_IDENTITY_DB_URL   v2 identity schema    default postgresql://identity:identity@localhost:5432/core
#   IDENTITY_URL         v2 sign-in            default http://localhost:8120
#   GEO_URL              v2 address check      default http://localhost:8200/modules/geo (Google through geo)
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
SEED=1
[[ "${1:-}" == "--no-seed" ]] && SEED=0
V1_DB_URL="${V1_DB_URL:-postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact}"
V2_IDENTITY_DB_URL="${V2_IDENTITY_DB_URL:-postgresql://identity:identity@localhost:5432/core}"
IDENTITY_URL="${IDENTITY_URL:-http://localhost:8120}"
GEO_URL="${GEO_URL:-http://localhost:8200/modules/geo}"
OUT=.local/migrate
mkdir -p "$OUT"
chmod 700 "$OUT"

for url in "$V1_DB_URL" "$V2_IDENTITY_DB_URL" "$IDENTITY_URL" "$GEO_URL"; do
  case "$url" in
    *@localhost:*|*@127.0.0.1:*|http://localhost:*|http://127.0.0.1:*) ;;
    *) echo "rehearse: $url is not local; this rehearsal only runs against local copies" >&2; exit 1 ;;
  esac
done
with_path() { [[ "$1" == *\?* ]] && echo "$1&options=-csearch_path%3D$2" || echo "$1?options=-csearch_path%3D$2"; }
KC="$(with_path "$V1_DB_URL" keycloak)"
ID="$(with_path "$V2_IDENTITY_DB_URL" identity)"
IMPORT=(python3 tools/migrate/keycloak_to_identity.py --keycloak "$KC" --identity "$ID" --role-map tools/migrate/roles.v1.json --verify-addresses "$GEO_URL")

psql -X -q -c 'select 1' "$KC" >/dev/null 2>&1 || { echo "rehearse: v1 database not reachable: tools/migrate/v1-local.sh up" >&2; exit 1; }
psql -X -q -c 'select 1 from user_account limit 1' "$ID" >/dev/null 2>&1 \
  || { echo "rehearse: v2 identity schema not reachable or not migrated yet: make up" >&2; exit 1; }
curl -fsS -o /dev/null "$IDENTITY_URL/login" || { echo "rehearse: v2 sign-in page not answering at $IDENTITY_URL/login: make up" >&2; exit 1; }

if [[ $SEED == 1 ]]; then
  echo "==> 1. seed v1 test users"
  python3 tools/migrate/v1_seed_users.py --v1-db "$V1_DB_URL"
  # A re-seed gives the test users new Keycloak ids (and new address ids); drop the previous run's copies from v2 so their
  # emails are free.
  psql -X -q -v ON_ERROR_STOP=1 "$ID" -c "delete from user_account where email like 'migrate-test+%@example.com';"
fi

echo "==> 2. report (what will move, what is skipped and why)"
"${IMPORT[@]}" report | tee "$OUT/report.txt"
echo "==> 3. SQL for review: $OUT/import.sql"
"${IMPORT[@]}" sql > "$OUT/import.sql"
chmod 600 "$OUT/import.sql"
echo "==> 4. apply"
"${IMPORT[@]}" apply >/dev/null
echo "==> 5. apply again (a re-run must change nothing and fail nothing)"
"${IMPORT[@]}" apply >/dev/null
echo "==> 6. verify (read back from v2)"
"${IMPORT[@]}" verify | tee "$OUT/verify.txt"
if [[ $SEED == 1 ]]; then
  echo "==> 7. sign in to v2 as each test user with their v1 password"
  python3 tools/migrate/signin_check.py --identity-url "$IDENTITY_URL" | tee "$OUT/signin.txt"
fi
echo "Rehearsal passed. Outputs in $OUT/."
