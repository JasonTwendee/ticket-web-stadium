#!/usr/bin/env bash
set -euo pipefail

if [[ "${CONFIRM:-}" != "yes" ]]; then
  echo "Refusing to restore without CONFIRM=yes. This replaces the ticketing database."
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILE="${1:-}"
if [[ -z "$FILE" || ! -f "$FILE" ]]; then
  echo "Usage: CONFIRM=yes $0 /path/to/ticketing.dump"
  exit 1
fi

COMPOSE="docker compose -f $ROOT_DIR/infra/docker-compose.yml"
$COMPOSE stop server worker
$COMPOSE exec -T postgres dropdb -U ticketing --if-exists ticketing
$COMPOSE exec -T postgres createdb -U ticketing ticketing
$COMPOSE exec -T postgres pg_restore -U ticketing -d ticketing < "$FILE"
$COMPOSE start server worker
echo "Restore completed from $FILE"
