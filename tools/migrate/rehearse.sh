#!/usr/bin/env bash
# v1 -> v2 migration rehearsal, end to end on this machine (docs/runbooks/v1-to-v2-migration.md, "Local rehearsal"):
# users (with Google-verified addresses), then orders with payments and refunds, then reviews, with the same Go program
# the console runs (tools/migrate, `make migrate-console`).
#
#   tools/migrate/rehearse.sh            seed v1 test users and their order history, migrate users, orders and reviews into
#                                        v2 (each applied twice), verify each, sign in as each test user
#   tools/migrate/rehearse.sh --no-seed  same against whatever v1 holds now (e.g. a restored UAT copy)
#
# Needs v1 up (make migrate-v1-up) and v2 up (make up). Reports, SQL and verify output go to .local/migrate/local/
# (git-ignored). The migrate command line applies only to databases on this computer.
#   V1_DB_URL      v1 database        default postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact
#   V2_DB_URL      v2 core database   default postgresql://postgres:postgres@localhost:5432/core
#   IDENTITY_URL   v2 sign-in         default http://localhost:8120
#   GEO_URL, CARRIER_URL              default http://localhost:8200/modules/{geo,carrier-gateway}
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
SEED=1
[[ "${1:-}" == "--no-seed" ]] && SEED=0
V1_DB_URL="${V1_DB_URL:-postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact}"
V2_DB_URL="${V2_DB_URL:-postgresql://postgres:postgres@localhost:5432/core}"
IDENTITY_URL="${IDENTITY_URL:-http://localhost:8120}"
OUT=.local/migrate/local
mkdir -p "$OUT" .local/bin
chmod 700 .local/migrate "$OUT"

export MIGRATE_V1_KEYCLOAK="$V1_DB_URL?options=-csearch_path%3Dkeycloak"
export MIGRATE_V1_APP="$V1_DB_URL"
export MIGRATE_V2="$V2_DB_URL"
export MIGRATE_GEO="${GEO_URL:-http://localhost:8200/modules/geo}"
export MIGRATE_CARRIER="${CARRIER_URL:-http://localhost:8200/modules/carrier-gateway}"
with_path() { [[ "$1" == *\?* ]] && echo "$1&options=-csearch_path%3D$2" || echo "$1?options=-csearch_path%3D$2"; }

echo "==> building the migrate program"
(cd tools/migrate && go build -o ../../.local/bin/migrate ./cmd/migrate)
M=.local/bin/migrate
json_to() { local tmp; tmp="$(mktemp)"; "$M" "$1" > "$tmp" && mv "$tmp" "$2"; } # never truncates the file it reads

curl -fsS -o /dev/null "$IDENTITY_URL/login" || { echo "rehearse: v2 sign-in page not answering at $IDENTITY_URL/login: make up" >&2; exit 1; }

if [[ $SEED == 1 ]]; then
  echo "==> 1. seed v1 test users and their order history"
  [[ -f "$OUT/sellers.json" ]] || json_to sellers "$OUT/sellers.json"
  read -r STORE ORG < <(python3 -c 'import json, sys
m = json.load(open(sys.argv[1]))
print(*next(((k, v["orgId"]) for k, v in m.items() if v.get("orgId") and v.get("fulfilment", "SELLER_FULFILLED") == "SELLER_FULFILLED"), ("", "")))' "$OUT/sellers.json")
  CATALOG="$(with_path "$V2_DB_URL" catalog)"
  TITLE="$(psql -X -At "$CATALOG" -c "select title from product where owner_org = '$ORG' and status <> 'DELETED' order by created_at limit 1" 2>/dev/null || true)"
  SEED_ORDERS=()
  if [[ -n "$STORE" && -n "$TITLE" ]]; then SEED_ORDERS=(--order-store "$STORE" --order-title "$TITLE"); else echo "  (no v2 product for a mapped seller: test orders and reviews not seeded)"; fi
  tools/migrate/clean.sh >/dev/null
  python3 tools/migrate/v1_seed_users.py --v1-db "$V1_DB_URL" ${SEED_ORDERS[@]+"${SEED_ORDERS[@]}"}
fi
[[ -f "$OUT/sellers.json" ]] || { echo "==> sellers.json: v1 stores matched to v2 sellers by name (check it)"; json_to sellers "$OUT/sellers.json"; cat "$OUT/sellers.json"; }

for step in users orders; do
  echo "==> $step: preview, apply twice, verify"
  "$M" "$step" preview | tee "$OUT/$step-report.txt"
  "$M" "$step" apply >/dev/null
  "$M" "$step" apply >/dev/null
  "$M" "$step" verify | tee "$OUT/$step-verify.txt"
done

echo "==> reviews: match products ($OUT/product-map.json), preview, apply twice, verify"
json_to products "$OUT/product-map.json"
"$M" reviews preview | tee "$OUT/reviews-report.txt"
"$M" reviews apply >/dev/null
"$M" reviews apply >/dev/null
"$M" reviews verify | tee "$OUT/reviews-verify.txt"

if [[ $SEED == 1 ]]; then
  echo "==> sign in to v2 as each test user with their v1 password"
  python3 tools/migrate/signin_check.py --identity-url "$IDENTITY_URL" | tee "$OUT/signin.txt"
fi
echo "Rehearsal passed. Outputs in $OUT/."
