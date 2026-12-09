# 05. Luồng xử lý chi tiết

Isolation mặc định `READ COMMITTED`.

## 1. Trạng thái
```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> paid: webhook thành công
  pending --> expired: quá hạn
  pending --> cancelled: người mua hủy
  pending --> needs_refund: sai số tiền
  expired --> paid: tiền về trễ, còn chỗ
  cancelled --> paid: tiền về trễ, còn chỗ
  expired --> needs_refund: tiền về trễ, hết chỗ
  cancelled --> needs_refund: tiền về trễ, hết chỗ
```
Chỗ: `available → held → sold`; `held → available` khi đơn hết hạn hoặc hủy.
Vé: `valid → used`; `revoked` dành cho sau POC.

## 2. Giữ chỗ (`POST /orders`)
Kiểm tra ngoài transaction: token, giờ mở bán, khu thuộc sự kiện, `seat_ids` cho khu ngồi hoặc `quantity` cho khu đứng (đúng một trong hai).
`request_hash` = SHA-256 của `{zone_id, phone, seat_ids đã sắp xếp | quantity}`.

```
BEGIN
1. Tìm đơn theo (email, idempotency_key)
     có, cùng request_hash  -> COMMIT, trả 200 đơn cũ
     có, khác request_hash  -> ROLLBACK, 422

2. INSERT INTO purchase_quota (event_id, email, quantity) VALUES ($e, $m, $n)
   ON CONFLICT (event_id, email)
   DO UPDATE SET quantity = purchase_quota.quantity + EXCLUDED.quantity
     WHERE purchase_quota.quantity + EXCLUDED.quantity <= $max
   RETURNING quantity;
     không có dòng -> ROLLBACK, QUOTA_EXCEEDED

3a. Khu ngồi:
   SELECT id FROM inventory
   WHERE id = ANY($ids) AND zone_id = $z AND status = 'available'
   ORDER BY id FOR UPDATE SKIP LOCKED;
     ít hơn n dòng -> ROLLBACK, SEAT_UNAVAILABLE

3b. Khu đứng:
   SELECT id FROM inventory
   WHERE zone_id = $z AND status = 'available'
   ORDER BY id LIMIT $n FOR UPDATE SKIP LOCKED;
     ít hơn n dòng -> ROLLBACK, SOLD_OUT

4. INSERT orders (..., expires_at = now() + HOLD_TTL)
5. UPDATE inventory SET status='held', order_id=$o WHERE id = ANY($locked)
6. INSERT order_items (giá lấy từ zones.price)
COMMIT
```
Hai request đồng thời cùng idempotency key: request sau chờ ở bước 2, rồi có thể gặp lỗi unique ở bước 4. Bắt lỗi này, rollback, đọc lại đơn và trả như bước 1. Nếu bước 2 trả QUOTA_EXCEEDED, cũng đọc lại theo key trước khi báo lỗi.

Thứ tự khóa không tạo vòng: giữ chỗ khóa hạn mức rồi lấy ghế bằng `SKIP LOCKED` (không chờ ghế). Không được đổi `SKIP LOCKED` thành chờ khóa.

## 3. Nhả chỗ quá hạn (worker, mỗi 10 giây)
Lặp đến khi hết việc, mỗi lần một transaction:
```
BEGIN
  SELECT id, event_id, email, quantity FROM orders
  WHERE status='pending' AND expires_at < now()
  ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED;
  Với mỗi đơn:
    UPDATE inventory SET status='available', order_id=NULL
      WHERE order_id=$o AND status='held';
    UPDATE purchase_quota SET quantity = quantity - $n WHERE event_id=$e AND email=$m;
    UPDATE orders SET status='expired' WHERE id=$o;
COMMIT
```
Hủy đơn dùng cùng hàm, đặt `cancelled`, sau khi `SELECT ... FOR UPDATE` đơn và kiểm tra còn `pending`.
Để tránh deadlock giữa các lô, xử lý đơn trong lô theo thứ tự (event_id, email). Gặp lỗi deadlock (`40P01`) thì retry tối đa 3 lần.

## 4. Webhook thanh toán
Chữ ký: `hex(HMAC_SHA256(WEBHOOK_SECRET, timestamp + "." + raw_body))`. So sánh constant-time. Từ chối nếu lệch quá 5 phút.

```
BEGIN
1. SELECT * FROM orders WHERE id=$o FOR UPDATE            (không có -> 404)
2. Đã có payments.provider_txn_id này -> COMMIT, 200
3. status = 'failed'                  -> INSERT payment failed; 200
4. amount <> order.total              -> INSERT amount_mismatch;
       nếu đơn pending: nhả chỗ, trả hạn mức, đơn = needs_refund
       outbox needs_refund
5. đơn pending (kể cả quá hạn nhưng chưa bị nhả) -> INSERT succeeded; FULFIL
6. đơn paid | needs_refund            -> INSERT duplicate; outbox needs_refund
7. đơn expired | cancelled            -> INSERT succeeded; RECLAIM
COMMIT
```
**FULFIL:** `inventory` held → sold (phải đúng `quantity` dòng, sai thì rollback và log lỗi nghiêm trọng); tạo mỗi chỗ một `tickets`; đơn `paid`, `paid_at=now()`; ghi outbox `tickets_issued`.

**RECLAIM** (trong `SAVEPOINT`):
1. Cộng hạn mức bằng câu upsert ở mục 2.
2. Khu ngồi: khóa đúng các ghế trong `order_items`. Khu đứng: khóa `quantity` chỗ trống bất kỳ cùng khu, thay `order_items` theo chỗ mới.
3. Đủ chỗ: gán `held` cho đơn rồi chạy FULFIL.
4. Thiếu: `ROLLBACK TO SAVEPOINT`, đơn `needs_refund`, ghi outbox.

## 5. Cổng giả lập
`/orders/{id}/pay` trả `redirect_url = /mock-gateway#t=<pay token>`. Trang gọi `/mock-gateway/complete`; server tự POST webhook đã ký vào chính mình.
- `success`: gửi ngay. `fail`: status failed. `delayed`: gửi sau `delay_seconds` (task trong bộ nhớ, mất khi restart là chấp nhận được). `duplicate`: gửi cùng một `provider_txn_id` 3 lần song song.
Mỗi lần thử tạo `provider_txn_id` mới.

## 6. Hàng chờ
| Key | Kiểu | Nội dung |
|---|---|---|
| `q:{eid}:seq` | counter | số thứ tự |
| `q:{eid}:waiting` | ZSET | sid → thứ tự |
| `q:{eid}:seen` | ZSET | sid → lần poll cuối |
| `q:{eid}:active` | ZSET | sid → thời điểm hết hạn token |

- Join: nếu sid đã ở waiting hoặc active thì giữ nguyên; nếu không `ZADD waiting INCR(seq)`. Mỗi bước join là một Lua script.
- Status: active → trả token; waiting → `ZRANK + 1`, cập nhật seen; không có → 404 (client join lại). `poll_after_ms` = 5000 ± ngẫu nhiên 1000.
- Admit (worker, mỗi giây, một Lua script): xóa active hết hạn; xóa waiting không poll quá 60 giây; chuyển `min(QUEUE_ADMIT_PER_SECOND, QUEUE_MAX_ACTIVE - ZCARD active)` sid đầu hàng sang active.
- Trước `sale_opens_at`: cho join, không admit.
- Đơn `paid`: server `ZREM active sid` sau khi commit (best effort).
- Token adm kiểm bằng chữ ký và hạn, không tra Redis.

## 7. OTP
Mã sinh bằng CSPRNG. Lưu `otp:{eid}:{email}` = HMAC của mã và số lần sai, TTL 300 giây. Dùng xong xóa. Gửi email trực tiếp trong tác vụ nền (không qua outbox).

## 8. QR và soát vé
`qr = "T1." + b64url(JSON{"t":ticket_id,"e":event_id}) + "." + b64url(Ed25519(phần trước dấu chấm cuối))`

```
1. Sai định dạng hoặc chữ ký -> invalid_signature
2. e khác sự kiện            -> wrong_event
3. UPDATE tickets SET status='used', used_at=now()
   WHERE id=$t AND status='valid' RETURNING ...   -> accepted
4. Không có dòng: đọc vé -> already_used | revoked | not_found
5. Ghi checkins cho mọi kết quả (ticket_id NULL nếu không xác định được)
```

## 9. Outbox (worker, mỗi 2 giây)
1. Nhận việc: một câu `UPDATE outbox SET next_attempt_at = now() + interval '2 minutes', attempts = attempts + 1 WHERE id IN (SELECT id ... WHERE sent_at IS NULL AND attempts < 10 AND next_attempt_at <= now() FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING *`.
2. Gửi email ngoài transaction.
3. Thành công: đặt `sent_at`. Lỗi: ghi `last_error`, `next_attempt_at = now() + 2^attempts giây` (tối đa 1 giờ).
Có thể gửi trùng nếu worker chết giữa chừng; chấp nhận trong POC.

Email `tickets_issued`: tên sự kiện, danh sách ghế, liên kết `{PUBLIC_URL}/tickets/{order_id}#t=<view token>`.
`needs_refund`: log cảnh báo và gửi cho `ADMIN_EMAIL`.
