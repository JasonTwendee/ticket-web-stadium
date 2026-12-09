#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-/tmp/ticketing-backups}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%F-%H%M)"
FILE="$BACKUP_DIR/ticketing-$STAMP.dump"

docker compose -f "$ROOT_DIR/infra/docker-compose.yml" exec -T postgres \
  pg_dump -U ticketing -d ticketing -Fc > "$FILE"

find "$BACKUP_DIR" -name 'ticketing-*.dump' -mtime +7 -delete
echo "Backup written: $FILE"
