#!/usr/bin/env bash
# Run the Apache JMeter shopper journey (tools/perf/jmeter/shopper-journey.jmx) headless and build the HTML report.
#
# Usage:
#   tools/perf/run-jmeter.sh                          # 20 users, 1 minute ramp, 5 minutes, against the local stack
#   JM_THREADS=200 JM_RAMP=120 JM_DURATION=900 tools/perf/run-jmeter.sh
#   JM_HOST=uat.afrotransact.com JM_PORT=443 JM_PROTOCOL=https JM_SEARCH_HOST=uat.afrotransact.com JM_SEARCH_PORT=443 tools/perf/run-jmeter.sh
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
HOST="${JM_HOST:-127.0.0.1}"
PORT="${JM_PORT:-8200}"
PROTOCOL="${JM_PROTOCOL:-http}"
SEARCH_HOST="${JM_SEARCH_HOST:-127.0.0.1}"
SEARCH_PORT="${JM_SEARCH_PORT:-8201}"

OUT="$ROOT/results/jmeter-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"

echo "==> JMeter users=$THREADS ramp=${RAMP}s duration=${DURATION}s think=${THINK}ms"
echo "    gateway=$PROTOCOL://$HOST:$PORT search=$SEARCH_HOST:$SEARCH_PORT  results=$OUT"
exec jmeter -n -t "$ROOT/jmeter/shopper-journey.jmx" \
  -Jthreads="$THREADS" -Jrampup="$RAMP" -Jduration="$DURATION" -Jthink="$THINK" \
  -Jprotocol="$PROTOCOL" -Jhost="$HOST" -Jport="$PORT" -Jsearch_host="$SEARCH_HOST" -Jsearch_port="$SEARCH_PORT" \
  -Jmarket="$PERF_MARKET" -Jzip="$PERF_ZIP" -Jq="$PERF_SEARCH_Q" \
  -l "$OUT/results.jtl" -e -o "$OUT/report" "$@"
