#!/usr/bin/env bash
# One-off: prepares everything carrier-gateway needs in an external-Postgres environment (UAT by default), reading the database
# details you already keep in config.env / secrets.local.env:
#   1. runs infra/ops/postgres/release-1-bootstrap.sh (adds the carriers role + schema; idempotent, touches nothing else)
#   2. re-renders the Secrets WITH carrier-gateway, so afrotransact-go-secrets gains CARRIER_GATEWAY_DB_URL
#   3. checks the key is there (names only, never values)
# It does NOT switch the module on: tell Claude when it prints DONE.
#
#   cd infra/ovh-vps
#   STATE_DIR=$HOME/.afrotransact-uat ./enable-carrier-gateway.sh   # CONFIRM_CONTEXT=<your kubectl context> if apply.sh asks        # the directory holding generated.env from your last secrets.sh run
# Needs bash 4.4+ (macOS: brew install bash), psql, kubectl pointed at the UAT cluster.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PROFILE="${PROFILE:-uat}" DB_LAYOUT=schema
. "$here/lib.sh"
load_config

[[ "$DB_MODE" == external ]] || die "this script is for DB_MODE=external (config.env)"
gen_file="$STATE_DIR/generated.env"
# Safety: with the wrong STATE_DIR secrets.sh would invent new passwords and rotate every secret. Refuse unless the file is the real one.
if ! grep -q '^DBPW_geo=' "$gen_file" 2>/dev/null; then
  echo "error: $gen_file has no DBPW_geo: this is not the state directory of your earlier secrets.sh run." >&2
  echo "candidates on this machine:" >&2
  ls -d "$HOME"/.afrotransact* /var/lib/afrotransact 2>/dev/null | sed 's/^/  /' >&2 || true
  echo "re-run with STATE_DIR=<that directory>" >&2
  exit 1
fi
command -v psql >/dev/null || die "psql is required"
command -v kubectl >/dev/null || die "kubectl is required"

log "1/3 database role and schema (carriers)"
export PGHOST="$EXTERNAL_PG_HOST" PGPORT="${EXTERNAL_PG_PORT:-5432}" PGUSER="$EXTERNAL_PG_ADMIN_USER" PGPASSWORD="$EXTERNAL_PG_ADMIN_PASSWORD"
export PGSSLMODE="${EXTERNAL_PG_SSLMODE:-require}" PGDATABASE=postgres
[[ -z "${EXTERNAL_PG_CA_FILE:-}" ]] || export PGSSLROOTCERT="$EXTERNAL_PG_CA_FILE"
STATE_DIR="$STATE_DIR" "$here/../ops/postgres/release-1-bootstrap.sh"

log "2/3 Secrets with carrier-gateway (rendered to a temp folder, applied the way uat-bootstrap-cluster.sh does)"
conf="$(mktemp)"; out="$(mktemp -d)"; trap 'rm -rf "$conf" "$out"' EXIT
{ cat "$here/services.launch.conf"; grep -q '^carrier-gateway' "$here/services.launch.conf" || echo "carrier-gateway  go    carriers      3"; } > "$conf"
( cd "$here" && SERVICES_CONF="$conf" STATE_DIR="$STATE_DIR" SECRETS_OUT="$out" ./secrets.sh services )
( cd "$here/../.." && ENV=uat CONFIRM_CONTEXT="${CONFIRM_CONTEXT:-}" infra/ops/secrets/apply.sh --plain "$out" )

log "3/3 check"
keys="$(kubectl -n "$NS" get secret afrotransact-go-secrets -o json | python3 -c 'import json,sys; print("\n".join(sorted(json.load(sys.stdin)["data"])))')"
echo "  database keys now in the secret: $(grep -x '.*_DB_URL' <<<"$keys" | tr '\n' ' ')"
for k in CARRIER_GATEWAY_DB_URL REDIS_URL GEO_DB_URL; do
  grep -qx "$k" <<<"$keys" && echo "  ok   $k" || { echo "  MISSING $k" >&2; exit 1; }
done
echo "DONE: tell Claude, who switches carrier-gateway on."
