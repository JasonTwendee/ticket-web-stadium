-- Manual invariant report. Use scripts/db-check.sh for pass/fail.
-- I1: one live ticket per seat
SELECT 'I1' AS check, inventory_id, count(*) AS n
FROM tickets WHERE status IN ('valid','used')
GROUP BY inventory_id HAVING count(*) > 1;

-- I2: sold belongs to paid
SELECT 'I2' AS check, i.id
FROM inventory i JOIN orders o ON o.id=i.order_id
WHERE i.status='sold' AND o.status <> 'paid';

-- I3: held belongs to pending
SELECT 'I3' AS check, i.id
FROM inventory i JOIN orders o ON o.id=i.order_id
WHERE i.status='held' AND o.status <> 'pending';

-- I4: paid has enough tickets
SELECT 'I4' AS check, o.id
FROM orders o LEFT JOIN tickets t ON t.order_id=o.id
WHERE o.status='paid'
GROUP BY o.id,o.quantity HAVING count(t.id) <> o.quantity;

-- I5: quota matches pending+paid
SELECT 'I5' AS check, q.event_id, q.email
FROM purchase_quota q
LEFT JOIN orders o ON o.event_id=q.event_id AND o.email=q.email
                  AND o.status IN ('pending','paid')
GROUP BY q.event_id,q.email,q.quantity
HAVING q.quantity <> COALESCE(sum(o.quantity),0);

SELECT 'D1' AS check, count(*) AS inventory FROM inventory i JOIN zones z ON z.id=i.zone_id WHERE z.event_id='00000000-0000-7000-8000-000000000001';
SELECT 'D6' AS check, provider_txn_id, count(*) AS n
FROM payments GROUP BY provider_txn_id HAVING count(*) > 1;
SELECT 'D7' AS check, count(*) AS stuck
FROM outbox WHERE sent_at IS NULL AND attempts >= 10;
