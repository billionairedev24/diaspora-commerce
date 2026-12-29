#!/usr/bin/env bash
# Run a k6 scenario against the local (or remote) stack.
#
# Usage:
#   tools/perf/run-k6.sh smoke
#   tools/perf/run-k6.sh gateway-readonly
#   tools/perf/run-k6.sh search
#   K6_VUS=50 K6_DURATION=2m tools/perf/run-k6.sh search
#   PERF_BEARER_TOKEN=… tools/perf/run-k6.sh gateway-readonly
#   K6_PROFILE=spike K6_VUS=300 tools/perf/run-k6.sh journey      (load, stress, spike, soak, breakpoint, smoke)
#
# Requires: k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "$ROOT/env.sh"

SCENARIO="${1:-smoke}"
SCRIPT="$ROOT/k6/scenarios/${SCENARIO}.js"

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 not found. Install: brew install k6  (or see tools/perf/README.md)" >&2
  exit 2
fi

if [[ ! -f "$SCRIPT" ]]; then
  echo "Unknown scenario: $SCENARIO (expected $SCRIPT)" >&2
  echo "Available: $(cd "$ROOT/k6/scenarios" && ls -1 *.js 2>/dev/null | sed 's/.js$//' | tr '\n' ' ')" >&2
  exit 2
fi

export GATEWAY_BFF_URL SEARCH_URL PERF_MARKET PERF_ZIP PERF_SEARCH_Q PERF_BEARER_TOKEN K6_PROFILE K6_HOLD K6_RATE_MAX CHECKOUT_ORDERS CHECKOUT_ACCOUNTS CHECKOUT_FULFILMENT CHECKOUT_PRODUCTS CHECKOUT_ITEMS CHECKOUT_QTY CHECKOUT_PER_USER CHECKOUT_STEPS CHECKOUT_STEP_TIME LOAD_USERS LOAD_PASSWORD LOAD_DOMAIN
# k6 reads K6_VUS / K6_DURATION as its own options (from the environment and from -e), which silently REPLACES the
# profiles of the journey and checkout scripts. For those two they are removed, and the user count is handed over as LOAD_VUS.
if [[ "$SCENARIO" == journey || "$SCENARIO" == checkout ]]; then
  default_vus="$PERF_VUS"
  [[ "$SCENARIO" == checkout ]] && default_vus=1
  vus="${K6_VUS:-$default_vus}"
  unset K6_VUS K6_DURATION
  echo "==> k6 scenario=$SCENARIO profile=${K6_PROFILE:-load} users=$vus"
  echo "    gateway=$GATEWAY_BFF_URL search=$SEARCH_URL"
  # Every run is saved and turned into a shareable page with graphs (tools/perf/report.py).
  mkdir -p "$ROOT/results"
  out="$ROOT/results/$SCENARIO-$(date +%Y%m%d-%H%M%S)"
  status=0
  trap : INT # Ctrl+C stops k6 (which finishes up), and the report is still written.
  k6 run -e LOAD_VUS="$vus" --out "json=$out.json" "${@:2}" "$SCRIPT" || status=$?
  if command -v python3 >/dev/null 2>&1; then
    python3 "$ROOT/report.py" "$out.json" "$out.html" || echo "Report not built; the raw results are in $out.json" >&2
  fi
  exit "$status"
fi

export K6_VUS="${K6_VUS:-$PERF_VUS}"
export K6_DURATION="${K6_DURATION:-$PERF_DURATION}"
echo "==> k6 scenario=$SCENARIO vus=$K6_VUS duration=$K6_DURATION"
echo "    gateway=$GATEWAY_BFF_URL search=$SEARCH_URL"
exec k6 run "$SCRIPT" "${@:2}"
