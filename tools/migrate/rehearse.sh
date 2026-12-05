#!/usr/bin/env bash
# v1 -> v2 migration rehearsal, end to end on this machine (docs/runbooks/v1-to-v2-migration.md, "Local rehearsal"):
# users (with Google-verified addresses), then orders with payments and refunds, then reviews.
#
#   tools/migrate/rehearse.sh            seed v1 test users and their order history, import users, orders and reviews into
#                                        v2 (each twice), verify each, sign in as each test user
#   tools/migrate/rehearse.sh --no-seed  same against whatever v1 holds now (e.g. a restored UAT copy)
#
# Needs v1 up (tools/migrate/v1-local.sh up) and v2 up (make up). Writes the report, the reviewed SQL and the verify output
# to .local/migrate/ (git-ignored). Only local databases: the URLs below are checked.
#   V1_DB_URL            v1 database           default postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact
#   V2_IDENTITY_DB_URL   v2 identity schema    default postgresql://identity:identity@localhost:5432/core
#   IDENTITY_URL         v2 sign-in            default http://localhost:8120
#   GEO_URL              v2 address check      default http://localhost:8200/modules/geo (Google through geo)
#   V2_ORDERS_DB_URL, V2_PAYMENTS_DB_URL, V2_CATALOG_DB_URL, V2_SELLER_DB_URL   default <schema>:<schema>@localhost:5432/core
#   SELLERS              v1 store -> v2 organisation and pickup point   default .local/migrate/sellers.json (made from
#                        `stores` when missing; CARRIER_URL, default http://localhost:8200/modules/carrier-gateway, for pickup points)
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
SEED=1
[[ "${1:-}" == "--no-seed" ]] && SEED=0
V1_DB_URL="${V1_DB_URL:-postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact}"
V2_IDENTITY_DB_URL="${V2_IDENTITY_DB_URL:-postgresql://identity:identity@localhost:5432/core}"
IDENTITY_URL="${IDENTITY_URL:-http://localhost:8120}"
GEO_URL="${GEO_URL:-http://localhost:8200/modules/geo}"
ORDERS="${V2_ORDERS_DB_URL:-postgresql://orders:orders@localhost:5432/core}"
PAYMENTS="${V2_PAYMENTS_DB_URL:-postgresql://payments:payments@localhost:5432/core}"
CATALOG="${V2_CATALOG_DB_URL:-postgresql://catalog:catalog@localhost:5432/core}"
SELLER="${V2_SELLER_DB_URL:-postgresql://seller:seller@localhost:5432/core}"
SELLERS="${SELLERS:-.local/migrate/sellers.json}"
CARRIER_URL="${CARRIER_URL:-http://localhost:8200/modules/carrier-gateway}"
OUT=.local/migrate
mkdir -p "$OUT"
chmod 700 "$OUT"

for url in "$V1_DB_URL" "$V2_IDENTITY_DB_URL" "$IDENTITY_URL" "$GEO_URL" "$ORDERS" "$PAYMENTS" "$CATALOG" "$SELLER"; do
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

ORDERS_IMPORT=(python3 tools/migrate/v1_orders_to_v2.py --v1 "$V1_DB_URL" --orders "$ORDERS" --payments "$PAYMENTS" --identity "$ID" --sellers "$SELLERS")
REVIEWS_IMPORT=(python3 tools/migrate/v1_reviews_to_v2.py --v1 "$V1_DB_URL" --catalog "$CATALOG" --orders "$ORDERS" --identity "$ID" --sellers "$SELLERS")
if [[ ! -f "$SELLERS" ]]; then
  echo "==> 0. $SELLERS: v1 stores matched to v2 organisations by name (check it; the house store is AfroTransact Retail)"
  python3 tools/migrate/v1_orders_to_v2.py stores --v1 "$V1_DB_URL" --seller "$SELLER" --carrier "$CARRIER_URL" > "$SELLERS"
  cat "$SELLERS"
fi

if [[ $SEED == 1 ]]; then
  echo "==> 1. seed v1 test users and their order history"
  # The seller store of the test orders and the title of a product its v2 organisation has, so one review can land.
  read -r STORE ORG < <(python3 -c 'import json, sys
m = json.load(open(sys.argv[1]))
print(*next(((k, v["orgId"]) for k, v in m.items() if v.get("orgId") and v.get("fulfilment", "SELLER_FULFILLED") == "SELLER_FULFILLED"), ("", "")))' "$SELLERS")
  TITLE="$(psql -X -At "$CATALOG" -c "select title from product where owner_org = '$ORG' and status <> 'DELETED' order by created_at limit 1" 2>/dev/null || true)"
  SEED_ORDERS=()
  if [[ -n "$STORE" && -n "$TITLE" ]]; then SEED_ORDERS=(--order-store "$STORE" --order-title "$TITLE"); else echo "  (no v2 product for a mapped seller: test orders and reviews not seeded)"; fi
  # The previous run's test orders, payments and reviews leave v2 first (their v1 ids change with every seed).
  psql -X -q -v ON_ERROR_STOP=1 "$CATALOG" -c "delete from product_review where order_number like 'MIGT-%';"
  psql -X -q -v ON_ERROR_STOP=1 "$PAYMENTS" -c "delete from payment_refund where payment_id in (select id from payment where metadata->>'v1OrderNumber' like 'MIGT-%'); delete from payment where metadata->>'v1OrderNumber' like 'MIGT-%';"
  psql -X -q -v ON_ERROR_STOP=1 "$ORDERS" -c "delete from order_line where order_id in (select id from customer_order where number like 'MIGT-%'); delete from shipment where order_id in (select id from customer_order where number like 'MIGT-%'); delete from customer_order where number like 'MIGT-%';"
  python3 tools/migrate/v1_seed_users.py --v1-db "$V1_DB_URL" ${SEED_ORDERS[@]+"${SEED_ORDERS[@]}"}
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

echo "==> 7. orders: report, SQL ($OUT/orders.sql), apply twice, verify"
"${ORDERS_IMPORT[@]}" report | tee "$OUT/orders-report.txt"
"${ORDERS_IMPORT[@]}" sql > "$OUT/orders.sql"
"${ORDERS_IMPORT[@]}" apply >/dev/null
"${ORDERS_IMPORT[@]}" apply >/dev/null
"${ORDERS_IMPORT[@]}" verify | tee "$OUT/orders-verify.txt"

echo "==> 8. reviews: product map ($OUT/product-map.json), report, apply twice, verify"
"${REVIEWS_IMPORT[@]}" map > "$OUT/product-map.json"
REVIEWS_IMPORT+=(--product-map "${REVIEW_PRODUCT_MAP:-$OUT/product-map.json}")
"${REVIEWS_IMPORT[@]}" report | tee "$OUT/reviews-report.txt"
"${REVIEWS_IMPORT[@]}" apply >/dev/null
"${REVIEWS_IMPORT[@]}" apply >/dev/null
"${REVIEWS_IMPORT[@]}" verify | tee "$OUT/reviews-verify.txt"

if [[ $SEED == 1 ]]; then
  echo "==> 9. sign in to v2 as each test user with their v1 password"
  python3 tools/migrate/signin_check.py --identity-url "$IDENTITY_URL" | tee "$OUT/signin.txt"
fi
echo "Rehearsal passed. Outputs in $OUT/."
