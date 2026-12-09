# 02. Mô hình miền

## Ngôn ngữ chung

| Khái niệm | Định nghĩa | Bảng |
|---|---|---|
| Sự kiện | Một buổi bán vé; một tenant có nhiều sự kiện | `events` |
| Khu | Khán đài ngồi hoặc khu đứng; có giá riêng | `zones` |
| Chỗ | Một ghế hoặc một vé đứng; đơn vị tồn kho | `inventory` |
| Đơn | Yêu cầu giữ 1–4 vé của một khu | `orders` |
| Dòng đơn | Chỗ được giữ và giá tại thời điểm giữ | `order_items` |
| Hạn mức | Số vé một email đã giữ/mua cho sự kiện | `purchase_quota` |
| Thanh toán | Kết quả từ cổng/webhook | `payments` |
| Vé | Quyền vào sân gắn một chỗ, có QR | `tickets` |
| Lượt soát | Một lần quét QR, kể cả thất bại | `checkins` |
| Outbox | Việc gửi email bền, retry được | `outbox` |
| Tenant | Một đơn vị vận hành/site bán vé; POC có Mỹ Đình | `tenants` |
| Nhân viên | Tài khoản `admin` hoặc `gate`, thuộc một tenant | `staff_users` |

## Quan hệ thực thể

```mermaid
erDiagram
  tenants ||--o{ events : owns
  tenants ||--o{ staff_users : scopes
  events ||--o{ zones : has
  zones ||--o{ inventory : has
  orders ||--|{ order_items : contains
  inventory ||--o{ order_items : referenced
  orders ||--o{ inventory : holds
  orders ||--o{ payments : receives
  orders ||--o{ tickets : issues
  tickets ||--o{ checkins : scanned
  events ||--o{ purchase_quota : limits
  staff_users ||--o{ checkins : performs
```

## Trạng thái

### Đơn (`orders.status`)

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> paid: webhook succeeded + FULFIL
  pending --> expired: quá expires_at, worker nhả
  pending --> cancelled: người mua hủy
  pending --> needs_refund: amount mismatch
  expired --> paid: tiền về trễ, RECLAIM đủ chỗ
  cancelled --> paid: tiền về trễ, RECLAIM đủ chỗ
  expired --> needs_refund: RECLAIM thiếu chỗ
  cancelled --> needs_refund: RECLAIM thiếu chỗ
  paid --> [*]
  needs_refund --> [*]
```

- `pending`: đang giữ chỗ, có `expires_at`.
- `paid`: đã thanh toán, đã tạo đủ vé, có `paid_at`.
- `expired`: hết hạn, ghế đã nhả, hạn mức đã trả.
- `cancelled`: người mua hủy, ghế đã nhả, hạn mức đã trả.
- `needs_refund`: đã nhận tiền nhưng không cấp được vé; cần xử lý thủ công.

### Chỗ (`inventory.status`)

```mermaid
stateDiagram-v2
  [*] --> available
  available --> held: giữ chỗ
  held --> sold: FULFIL
  held --> available: hết hạn / hủy / amount mismatch
  sold --> [*]
```

Ràng buộc DB: `(status = 'available') = (order_id IS NULL)`. `held` và `sold` bắt buộc có `order_id`.

### Vé (`tickets.status`)

```mermaid
stateDiagram-v2
  [*] --> valid: FULFIL
  valid --> used: check-in accepted
  valid --> revoked: sau POC
  used --> [*]
  revoked --> [*]
```

Mỗi `inventory_id` có tối đa một vé `valid|used` (partial unique index). `revoked` không được tính là vé sống.

## Luật nghiệp vụ và điểm thực thi

| Mã | Luật | Thực thi ở |
|---|---|---|
| BR-01 | Một chỗ chỉ thuộc tối đa một vé còn hiệu lực | `tickets_one_live_per_seat`; FULFIL kiểm `quantity` |
| BR-02 | Giữ chỗ 10 phút, không gia hạn | `expires_at = now() + HOLD_TTL`; worker |
| BR-03 | Tối đa 4 vé/email/sự kiện, tính cả held + paid; email trim + lowercase | `purchase_quota` upsert; normalize ở API |
| BR-04 | Một đơn 1–4 vé của một khu | `orders.quantity CHECK`; validate `zone_id` |
| BR-05 | Chỉ tạo đơn khi đã mở bán + có adm + buyer token | `POST /orders` guard |
| BR-06 | Khu đứng chọn số lượng; khu ngồi chọn đúng ghế | Validate `seat_ids` XOR `quantity` theo `zones.kind` |
| BR-07 | Giữ chỗ all-or-nothing | Transaction + rollback nếu thiếu chỗ |
| BR-08 | Thanh toán lỗi: đơn vẫn `pending`, thử lại đến hạn | Webhook `failed` chỉ ghi payment |
| BR-09 | Tiền về sau hạn/hủy: cấp lại nếu đủ chỗ + hạn mức, nếu không `needs_refund` | RECLAIM + savepoint |
| BR-10 | QR chỉ hiện từ `qr_reveal_at`; email chứa QR inline khi đã reveal. Demo có thể bật `EMAIL_QR_EARLY=true` để gửi QR sớm; trước đó gửi link + thời điểm mở QR | API tickets + email template |
| BR-11 | Mỗi vé chỉ accepted một lần | `UPDATE ... WHERE status='valid'` |
| BR-12 | Giá lấy từ DB lúc giữ chỗ, lưu `order_items` | `INSERT order_items SELECT zones.price` |

## Bất biến dữ liệu (I1–I5)

Chạy sau **mọi** test tranh chấp và mọi kịch bản tải. Mỗi truy vấn phải trả **0 dòng**.

```sql
-- I1: một chỗ không có hai vé còn hiệu lực
SELECT inventory_id FROM tickets WHERE status IN ('valid','used')
GROUP BY inventory_id HAVING count(*) > 1;

-- I2: chỗ đã bán phải thuộc đơn paid
SELECT i.id FROM inventory i JOIN orders o ON o.id = i.order_id
WHERE i.status = 'sold' AND o.status <> 'paid';

-- I3: chỗ đang giữ phải thuộc đơn pending
SELECT i.id FROM inventory i JOIN orders o ON o.id = i.order_id
WHERE i.status = 'held' AND o.status <> 'pending';

-- I4: đơn paid có đủ vé
SELECT o.id FROM orders o LEFT JOIN tickets t ON t.order_id = o.id
WHERE o.status = 'paid' GROUP BY o.id, o.quantity
HAVING count(t.id) <> o.quantity;

-- I5: hạn mức khớp với đơn pending + paid
SELECT q.event_id, q.email FROM purchase_quota q
LEFT JOIN orders o ON o.event_id = q.event_id AND o.email = q.email
                  AND o.status IN ('pending','paid')
GROUP BY q.event_id, q.email, q.quantity
HAVING q.quantity <> COALESCE(sum(o.quantity), 0);
```

## Quy tắc sở hữu và phân quyền

| Tài nguyên | Ai đọc/sửa | Quy tắc |
|---|---|---|
| Event, zone, ghế trống | Công khai / admission | Không lộ email/phone |
| Đơn | Đúng email trong buyer token | Sai chủ trả **404**, không 403 |
| Vé | View token hoặc buyer token của đơn | View token chỉ đọc đơn đó |
| Pay token | Chỉ đơn trong `oid` | Hết hạn theo `orders.expires_at` |
| Check-in | Staff `gate`/`admin` | Ghi `staff_id`, `gate`, `device_id` |
| Stats | Staff `admin` | `gate` bị 403 |
| Webhook | HMAC hợp lệ | Không dùng JWT |

## Quy tắc thời gian và tiền

- Mọi thời gian lưu UTC `TIMESTAMPTZ`; hiển thị `Asia/Ho_Chi_Minh`.
- Hạn giữ chỗ tính bằng `now()` của PostgreSQL, không dùng đồng hồ app.
- Client nhận `server_time` và tính countdown bằng offset (`performance.now()`), không dùng giờ máy khách.
- Tiền là `BIGINT` VND, không âm. Tổng đơn = `sum(order_items.price)`, server tính.
- `expires_at` không gia hạn. Hết hạn là hết hạn.

## Đồng thời và race condition

| Tình huống | Cơ chế | Kết quả |
|---|---|---|
| 1.000 người giữ 1 ghế | `FOR UPDATE SKIP LOCKED` + transaction | 1 thắng, còn lại `SEAT_UNAVAILABLE` |
| Cùng `Idempotency-Key` song song | Unique `(email, idempotency_key)` + đọc lại | 1 đơn, còn lại trả đơn cũ |
| Cùng key khác nội dung | `request_hash` | `IDEMPOTENCY_MISMATCH` |
| Vượt hạn mức song song | Upsert quota trong transaction | Không quá 4 |
| Đơn hết hạn đúng lúc webhook | `FOR UPDATE` đơn + trạng thái | FULFIL nếu còn pending/held; RECLAIM nếu đã expired |
| Webhook lặp | Unique `provider_txn_id` | 1 payment, 1 bộ vé, 1 outbox |
| Hai máy quét cùng vé | `UPDATE ... WHERE status='valid'` | 1 accepted, 1 already_used |
| Hai worker nhả cùng đơn | `SKIP LOCKED` + update có điều kiện | Không nhả hai lần |
| Worker chết giữa outbox | `attempts` + `next_attempt_at` | Có thể gửi trùng; chấp nhận POC |

## Sự kiện miền (outbox)

| Kind | Khi nào | Payload tối thiểu | Người nhận |
|---|---|---|---|
| `tickets_issued` | FULFIL hoặc RECLAIM thành công | `order_id`, `email`, `event_id`, `ticket_ids`, `view_token` | Người mua |
| `needs_refund` | Amount mismatch hoặc RECLAIM thiếu chỗ | `order_id`, `email`, `amount`, `reason` | `ADMIN_EMAIL` |

Outbox không chứa OTP (OTP gửi trực tiếp, TTL ngắn). Không chứa payload QR.

## Vòng đời dữ liệu

| Giai đoạn | Dữ liệu |
|---|---|
| Seed | 1 tenant, 3 event, 6 zone mỗi event, flagship 50.000 inventory, 2 staff |
| Mở bán | Queue Redis, OTP Redis |
| Giữ chỗ | Order pending, inventory held, quota tăng |
| Thanh toán | Payment, order paid, inventory sold, ticket valid, outbox |
| Hết hạn/hủy | Order expired/cancelled, inventory available, quota giảm |
| Soát vé | Ticket used, checkin |
| Sau demo | Giữ nguyên để đối soát; backup 7 ngày |

## Quy tắc biên (edge cases)

1. **Thanh toán sai số tiền:** ghi `amount_mismatch`; nếu đơn pending → nhả chỗ, trả quota, `needs_refund`; nếu đơn đã `paid` → **giữ paid**, chỉ ghi payment sai + outbox admin (tránh phá I2/I4 và vé vẫn scan được).
2. **Tiền về sau hạn, ghế còn:** RECLAIM trong savepoint; nếu đủ chỗ → FULFIL, đơn `paid`.
3. **Tiền về sau hạn, ghế mất:** `needs_refund`; **không** trừ quota lần hai.
4. **Webhook `failed`:** đơn vẫn pending; người mua thử lại đến hạn.
5. **Hủy đơn:** chỉ khi pending; nhả ghế + trả quota + `cancelled`.
6. **QR sai chữ ký:** `invalid_signature`, ghi checkin với `ticket_id = NULL` nếu không xác định.
7. **QR đúng nhưng khác sự kiện:** `wrong_event`.
8. **Vé đã dùng:** trả `already_used` kèm `first_scan.at`, `first_scan.gate`.
9. **Đơn paid nhận webhook lần nữa:** ghi `duplicate`; outbox `needs_refund` (theo đặc tả), không tạo vé mới.
10. **Redis mất dữ liệu queue:** client join lại; người đã có admission token vẫn mua được.
