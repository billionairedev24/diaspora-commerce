#!/usr/bin/env bash
# Run the Apache JMeter shopper journey (tools/perf/jmeter/shopper-journey.jmx) headless and build the HTML report.
#
# Usage:
#   tools/perf/run-jmeter.sh                          # 20 users, 1 minute ramp, 5 minutes, against the local stack
#   JM_THREADS=200 JM_RAMP=120 JM_DURATION=900 tools/perf/run-jmeter.sh
#   GATEWAY_BFF_URL=https://uat.afrotransact.com/api/bff SEARCH_URL=https://uat.afrotransact.com/api/bff tools/perf/run-jmeter.sh
#
# Results go to tools/perf/results/jmeter-<time>/ (results.jtl and report/index.html). Requires Apache JMeter 5.6+ and Java 17+.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck disable=SC1091
source "$ROOT/env.sh"

if ! command -v jmeter >/dev/null 2>&1; then
  echo "jmeter not found. Install: brew install jmeter  (or https://jmeter.apache.org/download_jmeter.cgi, needs Java 17+)" >&2
  exit 2
fi

THREADS="${JM_THREADS:-20}"
RAMP="${JM_RAMP:-60}"
DURATION="${JM_DURATION:-300}"
THINK="${JM_THINK:-1500}"
# The addresses come from GATEWAY_BFF_URL and SEARCH_URL (same settings as k6, e.g. .local/perf.env); JM_* overrides them.
split_url() { # url -> protocol host port base
  local url="${1%/}" proto rest hostport base=""
  proto="${url%%://*}"; rest="${url#*://}"; hostport="${rest%%/*}"
  [[ "$rest" == */* ]] && base="/${rest#*/}"
  local host="${hostport%%:*}" port
  if [[ "$hostport" == *:* ]]; then port="${hostport##*:}"; elif [[ "$proto" == https ]]; then port=443; else port=80; fi
  URL_PROTO="$proto"; URL_HOST="$host"; URL_PORT="$port"; URL_BASE="$base"
}
split_url "$GATEWAY_BFF_URL"
PROTOCOL="${JM_PROTOCOL:-$URL_PROTO}"
HOST="${JM_HOST:-$URL_HOST}"
PORT="${JM_PORT:-$URL_PORT}"
BASE="${JM_BASE:-$URL_BASE}"
split_url "$SEARCH_URL"
SEARCH_PROTOCOL="${JM_SEARCH_PROTOCOL:-$URL_PROTO}"
SEARCH_HOST="${JM_SEARCH_HOST:-$URL_HOST}"
SEARCH_PORT="${JM_SEARCH_PORT:-$URL_PORT}"
SEARCH_BASE="${JM_SEARCH_BASE:-$URL_BASE}"

OUT="$ROOT/results/jmeter-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"

echo "==> JMeter users=$THREADS ramp=${RAMP}s duration=${DURATION}s think=${THINK}ms"
echo "    gateway=$PROTOCOL://$HOST:$PORT$BASE search=$SEARCH_PROTOCOL://$SEARCH_HOST:$SEARCH_PORT$SEARCH_BASE  results=$OUT"
exec jmeter -n -t "$ROOT/jmeter/shopper-journey.jmx" \
  -Jthreads="$THREADS" -Jrampup="$RAMP" -Jduration="$DURATION" -Jthink="$THINK" \
  -Jprotocol="$PROTOCOL" -Jhost="$HOST" -Jport="$PORT" -Jbase="$BASE" -Jsearch_protocol="$SEARCH_PROTOCOL" -Jsearch_base="$SEARCH_BASE" -Jsearch_host="$SEARCH_HOST" -Jsearch_port="$SEARCH_PORT" \
  -Jmarket="$PERF_MARKET" -Jzip="$PERF_ZIP" -Jq="$PERF_SEARCH_Q" \
  -l "$OUT/results.jtl" -e -o "$OUT/report" "$@"
