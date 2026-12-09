#!/usr/bin/env bash
set -euo pipefail

DB_URL="${DATABASE_URL:-postgres://ticketing:ticketing_dev_password@127.0.0.1:5435/ticketing}"
fail=0

check() {
  local name="$1"
  local sql="$2"
  local result
  result="$(psql "$DB_URL" -tAc "$sql" | tr -d '[:space:]')"
  if [[ "$result" == "0" ]]; then
    echo "OK   $name"
  else
    echo "FAIL $name -> $result"
    fail=1
  fi
}

check "I1 one live ticket per seat" "SELECT count(*) FROM (SELECT inventory_id FROM tickets WHERE status IN ('valid','used') GROUP BY inventory_id HAVING count(*) > 1) x"
check "I2 sold belongs to paid" "SELECT count(*) FROM inventory i JOIN orders o ON o.id=i.order_id WHERE i.status='sold' AND o.status <> 'paid'"
check "I3 held belongs to pending" "SELECT count(*) FROM inventory i JOIN orders o ON o.id=i.order_id WHERE i.status='held' AND o.status <> 'pending'"
check "I4 paid has enough tickets" "SELECT count(*) FROM (SELECT o.id FROM orders o LEFT JOIN tickets t ON t.order_id=o.id WHERE o.status='paid' GROUP BY o.id,o.quantity HAVING count(t.id) <> o.quantity) x"
check "I5 quota matches pending+paid" "SELECT count(*) FROM (SELECT q.event_id,q.email FROM purchase_quota q LEFT JOIN orders o ON o.event_id=q.event_id AND o.email=q.email AND o.status IN ('pending','paid') GROUP BY q.event_id,q.email,q.quantity HAVING q.quantity <> COALESCE(sum(o.quantity),0)) x"
check "D1 seeded inventory count is 50000" "SELECT CASE WHEN count(*)=50000 THEN 0 ELSE 1 END FROM inventory i JOIN zones z ON z.id=i.zone_id WHERE z.event_id='00000000-0000-7000-8000-000000000001'"
check "D4 order total matches items" "SELECT count(*) FROM (SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id=o.id GROUP BY o.id,o.total HAVING sum(oi.price) <> o.total) x"
check "D5 paid ticket count matches quantity" "SELECT count(*) FROM (SELECT o.id FROM orders o LEFT JOIN tickets t ON t.order_id=o.id WHERE o.status='paid' GROUP BY o.id,o.quantity HAVING count(t.id) <> o.quantity) x"

if [[ "$fail" -ne 0 ]]; then
  echo "Database invariant check failed."
  exit 1
fi

echo "All invariants clean."
