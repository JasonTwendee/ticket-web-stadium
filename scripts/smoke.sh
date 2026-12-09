#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:8080}"
EVENT_ID="${EVENT_ID:-00000000-0000-7000-8000-000000000001}"

curl -fsS "$BASE_URL/healthz" >/dev/null
echo "OK healthz"
curl -fsS "$BASE_URL/readyz" >/dev/null
echo "OK readyz"
curl -fsS "$BASE_URL/api/v1/events/$EVENT_ID" >/dev/null
echo "OK event"
echo "Smoke passed."
