#!/usr/bin/env bash
# The old AfroTransact (v1, afrot/refined) on this machine, beside the v2 stack, for the users migration rehearsal.
#
#   tools/migrate/v1-local.sh up       v1 PostgreSQL (:5433) and Keycloak (:8180): all the users migration reads
#   tools/migrate/v1-local.sh full     the whole v1 backend too (gateway :8080, services 8082-8093); then run its web app with
#                                      `cd $V1_DIR/../afrotransact-v2-ui && npm run dev` (:3001) to see the old screens
#   tools/migrate/v1-local.sh status   what is running
#   tools/migrate/v1-local.sh down     stop v1 (keeps its data volume)
#
# V1_DIR (default ~/workspace/afrot/refined) is the v1 checkout. v1 keeps its own ports except Redis, Elasticsearch and
# review, which v2 uses (tools/migrate/v1-compose.side-by-side.yml).
set -euo pipefail

V1_DIR="${V1_DIR:-$HOME/workspace/afrot/refined}"
HERE="$(cd "$(dirname "$0")" && pwd)"
[[ -f "$V1_DIR/docker-compose.yml" ]] || { echo "v1-local: no docker-compose.yml in $V1_DIR (set V1_DIR)" >&2; exit 1; }
FILES=(-f "$V1_DIR/docker-compose.yml")
# v1's own local override (when the checkout has one) still applies, as it would with a plain `docker compose up` there.
[[ -f "$V1_DIR/docker-compose.override.yml" ]] && FILES+=(-f "$V1_DIR/docker-compose.override.yml")
FILES+=(-f "$HERE/v1-compose.side-by-side.yml")
compose() { docker compose --project-directory "$V1_DIR" "${FILES[@]}" "$@"; }

wait_for() { # name, command
  local i
  for i in $(seq 1 90); do
    if eval "$2" >/dev/null 2>&1; then echo "==> $1 ready"; return 0; fi
    sleep 2
  done
  echo "v1-local: $1 did not come up; see: docker logs afrotransact-$1" >&2
  exit 1
}

case "${1:-up}" in
  up)
    compose up -d postgres keycloak
    wait_for postgres "docker exec afrotransact-postgres pg_isready -U afrotransact -d afrotransact"
    wait_for keycloak "curl -fsS http://localhost:8180/realms/afrotransact/.well-known/openid-configuration"
    echo "v1 database: postgresql://localhost:5433/afrotransact (schemas keycloak, profile, ...)"
    echo "v1 Keycloak: http://localhost:8180/admin (admin login: KEYCLOAK_ADMIN in $V1_DIR/docker-compose.yml)"
    ;;
  full)
    compose up -d
    wait_for keycloak "curl -fsS http://localhost:8180/realms/afrotransact/.well-known/openid-configuration"
    echo "v1 gateway: http://localhost:8080. Web app: cd $V1_DIR/../afrotransact-v2-ui && npm run dev  (http://localhost:3001)"
    ;;
  status) compose ps ;;
  down) compose stop ;;
  *) sed -n '2,12p' "$0"; exit 64 ;;
esac
