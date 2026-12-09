# 03. Mô hình dữ liệu

Schema chuẩn hiện tại: `db/migrations/0001_init.sql` + `0002_multi_tenant_events.sql` + `0003_event_content.sql`. Mọi thay đổi sau merge phải là migration mới.

## Quy ước

| Chủ đề | Quy ước |
|---|---|
| ID | `UUID` cho event/order/ticket/payment/staff; `BIGINT IDENTITY` cho zone/inventory/checkin/outbox |
| ID mới | Đề xuất UUIDv7 (`Uuid::now_v7()`) để sortable; event seed dùng UUID cố định |
| Thời gian | `TIMESTAMPTZ`, UTC; app hiển thị `Asia/Ho_Chi_Minh` |
| Tiền | `BIGINT` VND; không âm |
| Trạng thái | `TEXT` + `CHECK` (POC); có thể chuyển enum sau |
| Email | Chuẩn hóa trim + lowercase trước khi ghi |
| Xóa | Không hard-delete dữ liệu nghiệp vụ; seed được phép xóa có kiểm soát |

## Quan hệ

```mermaid
erDiagram
  tenants ||--o{ events : owns
  tenants ||--o{ staff_users : scopes
  events ||--o{ zones : has
  events ||--o{ orders : sells
  events ||--o{ purchase_quota : limits
  zones ||--o{ inventory : contains
  zones ||--o{ orders : sold_in
  orders ||--|{ order_items : has
  inventory ||--o{ order_items : referenced
  orders ||--o{ inventory : holds
  orders ||--o{ payments : paid_by
  orders ||--o{ tickets : issues
  inventory ||--o{ tickets : seat
  tickets ||--o{ checkins : scanned
  staff_users ||--o{ checkins : performs
```

## Bảng

### `tenants`

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | UUID | PK | Seed `00000000-0000-7000-8000-000000000010` |
| `slug` | TEXT | NOT NULL, unique | `my-dinh` |
| `name` | TEXT | NOT NULL | Sân vận động Quốc gia Mỹ Đình |

### `events`

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | UUID | PK | Seed cố định cho sự kiện flagship |
| `tenant_id` | UUID | FK `tenants`, NOT NULL | Mặc định tenant Mỹ Đình |
| `slug` | TEXT | Unique `(tenant_id, slug)` khi có | URL/metadata |
| `name` | TEXT | NOT NULL | Tiếng Việt |
| `description` | TEXT | NULL | Mô tả hiển thị |
| `poster_url` | TEXT | NULL | Ảnh bìa trong `/images/` |
| `category` | TEXT | NULL | Âm nhạc/Thể thao |
| `venue` | TEXT | NOT NULL | |
| `starts_at` | TIMESTAMPTZ | NOT NULL | |
| `sale_opens_at` | TIMESTAMPTZ | NOT NULL | Queue/order chặn trước mốc này |
| `qr_reveal_at` | TIMESTAMPTZ | NOT NULL | Thời điểm mở QR |
| `status` | TEXT | CHECK `draft|published|archived` | Public list chỉ `published` |
| `published_at` | TIMESTAMPTZ | NULL | Set lần đầu publish |
| `lineup` | JSONB | default `[]` | Danh sách nghệ sĩ/khách mời |
| `gallery` | JSONB | default `[]` | Ảnh thư viện sự kiện |
| `faq` | JSONB | default `[]` | Câu hỏi thường gặp riêng sự kiện |
| `organizer` | TEXT | NULL | Ban tổ chức |
| `doors_open_at` | TIMESTAMPTZ | NULL | Giờ mở cổng |
| `duration_minutes` | INT | CHECK > 0 | Thời lượng |
| `age_limit` | INT | CHECK >= 0 | Độ tuổi tối thiểu |
| `terms` | TEXT | NULL | Điều khoản/lưu ý |

Seed tạo 3 sự kiện: flagship 50.000 vé + 2 sự kiện demo nhỏ hơn. Public list lọc theo tenant + `published`; staff admin thấy cả draft/archived.

### `zones`

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | BIGINT | PK identity | |
| `event_id` | UUID | FK `events` | |
| `code` | TEXT | NOT NULL, unique `(event_id, code)` | A/B/C/D/VIP/GA |
| `name` | TEXT | NOT NULL | |
| `kind` | TEXT | CHECK `seated|standing` | Quyết định validate đơn |
| `price` | BIGINT | CHECK `>= 0` | VND |
| `sort_order` | INT | NOT NULL default 0 | Thứ tự hiển thị |

### `orders`

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | UUID | PK | UUIDv7 đề xuất |
| `event_id` | UUID | FK `events` | |
| `zone_id` | BIGINT | FK `zones` | Một khu/đơn |
| `email` | TEXT | NOT NULL | Đã chuẩn hóa |
| `phone` | TEXT | NOT NULL | Chưa xác thực |
| `status` | TEXT | CHECK 5 trạng thái | default `pending` |
| `quantity` | INT | CHECK 1..4 | |
| `total` | BIGINT | CHECK `>= 0` | Server tính |
| `idempotency_key` | TEXT | NOT NULL | Unique `(email, key)` |
| `request_hash` | TEXT | NOT NULL | SHA-256 nội dung yêu cầu |
| `expires_at` | TIMESTAMPTZ | NOT NULL | `now() + HOLD_TTL` |
| `created_at` | TIMESTAMPTZ | NOT NULL default now() | |
| `paid_at` | TIMESTAMPTZ | NULL | |

Index: `orders_pending_expiry (expires_at) WHERE status='pending'`.

### `inventory`

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | BIGINT | PK identity | Khóa theo thứ tự tăng |
| `zone_id` | BIGINT | FK `zones` | |
| `row_label` | TEXT | NOT NULL | `R01`… hoặc `GA` |
| `seat_number` | INT | NOT NULL | 1..N |
| `status` | TEXT | CHECK `available|held|sold` | |
| `order_id` | UUID | FK `orders`, NULL | CHECK `(status='available') = (order_id IS NULL)` |
| — | — | Unique `(zone_id,row_label,seat_number)` | |

Index: `inventory_available (zone_id,id) WHERE status='available'`; `inventory_order (order_id) WHERE order_id IS NOT NULL`.

### `order_items`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `order_id` | UUID | FK `orders`, PK phần 1 |
| `inventory_id` | BIGINT | FK `inventory`, PK phần 2 |
| `price` | BIGINT | CHECK `>= 0` |

Giá chốt tại thời điểm giữ chỗ. RECLAIM khu đứng có thể thay `inventory_id` nhưng giữ giá.

### `purchase_quota`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `event_id` | UUID | FK `events`, PK phần 1 |
| `email` | TEXT | PK phần 2 |
| `quantity` | INT | CHECK 0..4 |

Giữ dòng với `quantity = 0` sau khi nhả (đề xuất) để I5 dễ kiểm và tránh insert/delete race. Có thể xóa khi 0 nếu chứng minh không race; cần thống nhất.

### `payments`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | UUID | PK |
| `order_id` | UUID | FK `orders` |
| `provider_txn_id` | TEXT | UNIQUE |
| `amount` | BIGINT | |
| `status` | TEXT | CHECK `succeeded|failed|duplicate|amount_mismatch` |
| `raw_payload` | JSONB | NOT NULL |
| `created_at` | TIMESTAMPTZ | default now() |

`provider_txn_id` unique là chốt idempotency webhook. Không có index riêng `order_id`; thêm nếu cần truy vấn audit.

### `tickets`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | UUID | PK |
| `order_id` | UUID | FK `orders` |
| `inventory_id` | BIGINT | FK `inventory` |
| `status` | TEXT | CHECK `valid|used|revoked` default valid |
| `issued_at` | TIMESTAMPTZ | default now() |
| `used_at` | TIMESTAMPTZ | NULL |

Index: unique partial `tickets_one_live_per_seat (inventory_id) WHERE status IN ('valid','used')`; `tickets_order (order_id)`.

### `staff_users`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | UUID | PK |
| `username` | TEXT | UNIQUE |
| `password_hash` | TEXT | Argon2id |
| `role` | TEXT | CHECK `admin|gate` |

Seed `admin`, `gate1`; mật khẩu từ env, không log.

### `checkins`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | BIGINT | PK identity |
| `ticket_id` | UUID | FK `tickets`, NULL nếu không xác định |
| `staff_id` | UUID | FK `staff_users` NOT NULL |
| `gate` | TEXT | NOT NULL |
| `device_id` | TEXT | NOT NULL |
| `result` | TEXT | CHECK 6 kết quả |
| `scanned_at` | TIMESTAMPTZ | default now() |

Index `checkins_ticket (ticket_id)`. Ghi **mọi** lần quét, kể cả invalid.

### `outbox`

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `id` | BIGINT | PK identity |
| `kind` | TEXT | CHECK `tickets_issued|needs_refund` |
| `payload` | JSONB | NOT NULL |
| `attempts` | INT | default 0 |
| `next_attempt_at` | TIMESTAMPTZ | default now() |
| `sent_at` | TIMESTAMPTZ | NULL |
| `last_error` | TEXT | NULL |

Index `outbox_due (next_attempt_at) WHERE sent_at IS NULL`.

## Dữ liệu seed

| Mã | Tên | Loại | Hàng × ghế | Số chỗ | Giá VND |
|---|---|---|---|---|---|
| A | Khán đài A | seated | 40 × 250 | 10.000 | 2.500.000 |
| B | Khán đài B | seated | 40 × 250 | 10.000 | 2.000.000 |
| C | Khán đài C | seated | 30 × 300 | 9.000 | 1.200.000 |
| D | Khán đài D | seated | 30 × 300 | 9.000 | 1.200.000 |
| VIP | Đứng VIP | standing | `GA` × 2.000 | 2.000 | 4.000.000 |
| GA | Đứng GA | standing | `GA` × 10.000 | 10.000 | 1.800.000 |

Sự kiện flagship tổng **50.000**. Nhãn hàng `R01`…`R40` cho khu ngồi; `GA` cho khu đứng. Dùng `generate_series`. Seed chạy lại được: `TRUNCATE ... RESTART IDENTITY CASCADE` trong transaction; từ chối `APP_ENV=production`.

Sự kiện mẫu: `sale_opens_at = now()`, `starts_at = now() + 30 days`, `qr_reveal_at = now()`.

Staff: `admin` (role admin), `gate1` (role gate); mật khẩu `SEED_ADMIN_PASSWORD`, `SEED_GATE_PASSWORD`, hash Argon2id.

## Truy vấn cốt lõi

### Giữ chỗ khu ngồi

```sql
SELECT id FROM inventory
WHERE id = ANY($1) AND zone_id = $2 AND status = 'available'
ORDER BY id
FOR UPDATE SKIP LOCKED;
-- trả về ít hơn n: ROLLBACK SEAT_UNAVAILABLE
UPDATE inventory SET status='held', order_id=$3 WHERE id = ANY($1);
```

### Giữ chỗ khu đứng

```sql
SELECT id FROM inventory
WHERE zone_id = $1 AND status = 'available'
ORDER BY id
LIMIT $2
FOR UPDATE SKIP LOCKED;
```

### Hạn mức

```sql
INSERT INTO purchase_quota (event_id, email, quantity) VALUES ($1,$2,$3)
ON CONFLICT (event_id, email)
DO UPDATE SET quantity = purchase_quota.quantity + EXCLUDED.quantity
  WHERE purchase_quota.quantity + EXCLUDED.quantity <= $4
RETURNING quantity;
```

### Nhả chỗ

```sql
UPDATE inventory SET status='available', order_id=NULL
WHERE order_id=$1 AND status='held';
UPDATE purchase_quota SET quantity = quantity - $2
WHERE event_id=$3 AND email=$4;
UPDATE orders SET status='expired' WHERE id=$1 AND status='pending';
```

### Soát vé

```sql
UPDATE tickets SET status='used', used_at=now()
WHERE id=$1 AND status='valid'
RETURNING id, order_id, inventory_id, used_at;
```

### Stats theo khu

```sql
SELECT z.code,
  count(*) FILTER (WHERE i.status='sold') AS sold,
  count(*) FILTER (WHERE i.status='held') AS held,
  count(*) FILTER (WHERE i.status='available') AS available,
  count(t.id) FILTER (WHERE t.status='used') AS checked_in
FROM zones z
JOIN inventory i ON i.zone_id=z.id
LEFT JOIN tickets t ON t.inventory_id=i.id
WHERE z.event_id=$1
GROUP BY z.id, z.code
ORDER BY z.sort_order;
```

Doanh thu: `SELECT COALESCE(sum(total),0) FROM orders WHERE event_id=$1 AND status='paid'`.

## Kiểm tra chất lượng dữ liệu

| Mã | Câu hỏi | Kỳ vọng |
|---|---|---|
| I1–I5 | Xem `02-domain-model.md` | 0 dòng |
| D1 | `count(*) inventory` | 50.000 |
| D2 | `count(*) inventory` theo zone/kind | Khớp bảng seed |
| D3 | `inventory.order_id` null ⇔ available | CHECK đã đảm bảo; vẫn kiểm |
| D4 | `sum(order_items.price) = orders.total` | 0 lệch |
| D5 | `count(*) tickets` của đơn paid | = `orders.quantity` |
| D6 | `payments.provider_txn_id` trùng | 0 |
| D7 | `outbox` sent_at null và attempts >= 10 | cảnh báo |

## Migration và thay đổi schema

| Quy tắc | Chi tiết |
|---|---|
| Bất biến | `0001_init.sql` không sửa sau merge |
| Đặt tên | `NNNN_short_description.sql` tăng dần |
| Nội dung | Một thay đổi logic/migration; có rollback note nếu phá dữ liệu |
| Chạy | `server migrate` dùng `sqlx::migrate!`; CI chạy trên DB trắng |
| Review | Migration là protected file; cần approval |
| Backfill | Tách migration + job backfill; không khóa bảng lâu |
| Index | Tạo `CONCURRENTLY` nếu bảng lớn; ngoài transaction |

### Migration đề xuất sau POC (chưa tạo)

`0002_perf_indexes.sql` (chỉ khi test tải chứng minh cần):

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS inventory_zone_status
  ON inventory (zone_id, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS payments_order
  ON payments (order_id);
```

Không thêm trước khi có số đo; tránh tối ưu mù.

## Lưu trữ và sao lưu

- `pg_dump -Fc` hằng ngày, giữ 7 bản, thử restore trước demo.
- Redis không cần backup nghiệp vụ; AOF `everysec` đủ cho queue/OTP/rate limit.
- Log không chứa PII/secret; xoay log theo ngày.
- Sau demo: giữ DB để đối soát; ẩn dữ liệu cá nhân nếu chia sẻ.
