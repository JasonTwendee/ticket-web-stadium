# Entity Index

> Trạng thái: **planned** — schema có trong `db/migrations/0001_init.sql` (promote T01).

| Entity | Table | Path | Repo | Module | Related Migration | Notes |
|---|---|---|---|---|---|---|
| Event | `events` | `api/crates/domain/src/model/event.rs` | `repo/pg/events.rs` | domain | `0001_init.sql` | 1 event POC |
| Zone | `zones` | `api/crates/domain/src/model/zone.rs` | `repo/pg/zones.rs` | domain | `0001_init.sql` | seated/standing |
| Inventory | `inventory` | `api/crates/domain/src/model/inventory.rs` | `repo/pg/inventory.rs` | domain | `0001_init.sql` | 50k rows |
| Order | `orders` | `api/crates/domain/src/model/order.rs` | `repo/pg/orders.rs` | domain | `0001_init.sql` | 5 statuses |
| OrderItem | `order_items` | `api/crates/domain/src/model/order.rs` | `repo/pg/orders.rs` | domain | `0001_init.sql` | price snapshot |
| PurchaseQuota | `purchase_quota` | `api/crates/domain/src/model/order.rs` | `repo/pg/orders.rs` | domain | `0001_init.sql` | 0..4 |
| Payment | `payments` | `api/crates/domain/src/model/payment.rs` | `repo/pg/payments.rs` | domain | `0001_init.sql` | txn unique |
| Ticket | `tickets` | `api/crates/domain/src/model/ticket.rs` | `repo/pg/tickets.rs` | domain | `0001_init.sql` | one live/seat |
| StaffUser | `staff_users` | `api/crates/domain/src/model/staff.rs` | `repo/pg/staff.rs` | domain | `0001_init.sql` | Argon2id |
| Checkin | `checkins` | `api/crates/domain/src/model/checkin.rs` | `repo/pg/checkins.rs` | domain | `0001_init.sql` | all scans |
| Outbox | `outbox` | `api/crates/domain/src/model/outbox.rs` | `repo/pg/outbox.rs` | domain | `0001_init.sql` | email queue |

## Important Constraints

| Constraint | Table | Rule |
|---|---|---|
| `tickets_one_live_per_seat` | `tickets` | Unique `inventory_id` where status valid/used |
| `orders (email, idempotency_key)` | `orders` | One order per key |
| `payments.provider_txn_id` | `payments` | Unique; webhook idempotency |
| `inventory (zone_id,row_label,seat_number)` | `inventory` | Unique seat |
| `inventory` CHECK | `inventory` | available ⇔ order_id NULL |
| `purchase_quota.quantity` | `purchase_quota` | 0..4 |
| `orders.quantity` | `orders` | 1..4 |

## Related Docs

- `docs/system/02-domain-model.md`
- `docs/system/03-data-model.md`
- `db/migrations/0001_init.sql`
