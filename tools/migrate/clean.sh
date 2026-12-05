#!/usr/bin/env bash
# Removes migration data from the LOCAL stacks, so a rehearsal can start again from v1 as it really is.
#
#   tools/migrate/clean.sh            the rehearsal's test data only: the migrate-test+ users and MIGT- orders (with their
#                                     payments, refunds and reviews) in v1 and in v2; real v1 data and what it became in v2 stay
#   tools/migrate/clean.sh --imported also everything the imports wrote into v2 (orders, payments, refunds, reviews, and the
#                                     accounts the users import created, with their addresses and roles); v1 is untouched
#
# Same database URLs as rehearse.sh; local addresses only.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
IMPORTED=0
[[ "${1:-}" == "--imported" ]] && IMPORTED=1
V1_DB_URL="${V1_DB_URL:-postgresql://afrotransact:afrotransact_dev@localhost:5433/afrotransact}"
ID="${V2_IDENTITY_DB_URL:-postgresql://identity:identity@localhost:5432/core}?options=-csearch_path%3Didentity"
ORDERS="${V2_ORDERS_DB_URL:-postgresql://orders:orders@localhost:5432/core}"
PAYMENTS="${V2_PAYMENTS_DB_URL:-postgresql://payments:payments@localhost:5432/core}"
CATALOG="${V2_CATALOG_DB_URL:-postgresql://catalog:catalog@localhost:5432/core}"
for url in "$V1_DB_URL" "$ID" "$ORDERS" "$PAYMENTS" "$CATALOG"; do
  case "$url" in
    *@localhost:*|*@127.0.0.1:*) ;;
    *) echo "clean: $url is not local; this only cleans local copies" >&2; exit 1 ;;
  esac
done
run() { psql -X -q -v ON_ERROR_STOP=1 "$1" -c "$2"; }

echo "==> test data in v2 (MIGT- orders, their payments and reviews; migrate-test+ accounts)"
run "$CATALOG" "delete from product_review where order_number like 'MIGT-%';"
run "$PAYMENTS" "delete from payment_refund where payment_id in (select id from payment where metadata->>'v1OrderNumber' like 'MIGT-%'); delete from payment where metadata->>'v1OrderNumber' like 'MIGT-%';"
run "$ORDERS" "delete from order_line where order_id in (select id from customer_order where number like 'MIGT-%'); delete from shipment where order_id in (select id from customer_order where number like 'MIGT-%'); delete from customer_order where number like 'MIGT-%';"
run "$ID" "delete from user_account where email like 'migrate-test+%@example.com';"
echo "==> test data in v1"
python3 tools/migrate/v1_seed_users.py --v1-db "$V1_DB_URL" --clean-only

if [[ $IMPORTED == 1 ]]; then
  echo "==> everything the imports wrote into v2 (by v1 ids)"
  SELLERS="${SELLERS:-.local/migrate/sellers.json}"
  [[ -f "$SELLERS" ]] || echo '{}' > "$SELLERS"
  python3 tools/migrate/v1_reviews_to_v2.py undo --v1 "$V1_DB_URL" --catalog "$CATALOG" --sellers "$SELLERS"
  python3 tools/migrate/v1_orders_to_v2.py undo --v1 "$V1_DB_URL" --orders "$ORDERS" --payments "$PAYMENTS" --identity "$ID" --sellers "$SELLERS"
  # Accounts the users import created: a v1 Keycloak id holding the role it granted. A v2 account with the same email
  # (a test sign-up) has its own id and stays.
  V1_IDS="$(psql -X -At "$V1_DB_URL" -c "select string_agg(quote_literal(id), ',') from keycloak.user_entity")"
  run "$ID" "delete from user_account where id::text in (${V1_IDS:-null}) and exists (select 1 from user_role r where r.user_id = user_account.id and r.granted_by = 'keycloak-import');"
  echo "removed the imported accounts (and, by cascade, their addresses, roles and social links)"
fi
echo "Clean."
