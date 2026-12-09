# 07. Luồng chạy

Isolation mặc định `READ COMMITTED`. Mọi mốc thời gian nghiệp vụ dùng `now()` của PostgreSQL.

## A. Vào hàng chờ và được admit

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant R as Redis
  participant W as Worker
  C->>S: POST /queue/join {event_id, sid?}
  S->>R: Lua: giữ nguyên nếu có; nếu không ZADD waiting INCR(seq)
  R-->>S: sid
  S-->>C: {sid}
  loop mỗi poll_after_ms
    C->>S: GET /queue/status?event_id&sid
    S->>R: ZRANK waiting; nếu active -> token
    R-->>S: vị trí / active
    S-->>C: waiting hoặc admitted + token
  end
  loop mỗi 1s
    W->>R: Lua admit: xóa active hết hạn, xóa waiting stale, chuyển N sid
  end
```

Chi tiết:
- Join trước `sale_opens_at`: được vào waiting, **không** admit.
- `sid` đã waiting/active: giữ nguyên, không cấp số mới.
- Status:
  - active → trả `admission_token` (typ `adm`, 15 phút) + `admission_expires_at`.
  - waiting → `position = ZRANK + 1`, cập nhật `seen`, `poll_after_ms = 5000 ± 1000`.
  - không có → 404; client join lại.
- Admit: `min(QUEUE_ADMIT_PER_SECOND, QUEUE_MAX_ACTIVE - ZCARD(active))`; chỉ admit sid có `seen` trong 60 s; join/status ghi `seen`; ghost bị xóa khỏi waiting.
- Sau khi đơn `paid`: server `ZREM active sid` best-effort sau commit.
- Redis lỗi: join/status trả 503; người đã có adm token vẫn mua được (rate limit bỏ qua + log cảnh báo).

## B. Gửi và xác thực OTP

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant R as Redis
  participant M as SMTP
  C->>S: POST /auth/otp {email} + X-Admission-Token
  S->>S: normalize email; kiểm rate limit
  S->>R: SET otp:{eid}:{email} = HMAC(code)+attempts EX 300
  S->>M: gửi OTP (background, trực tiếp)
  S-->>C: 202
  C->>S: POST /auth/verify {email, code}
  S->>R: GET + so sánh constant-time
  alt đúng
    S->>R: DEL key
    S-->>C: buyer token 30 phút
  else sai
    S->>R: INCR attempts; >=5 -> DEL
    S-->>C: 400 OTP_INVALID
  end
```

- OTP 6 số CSPRNG; TTL 300 s; resend 60 s; tối đa 5 lần sai/mã.
- Verify dùng Lua atomic: so hash, tăng attempts, xóa khi đúng/hết lượt; route có rate limit theo email/IP.
- Email chuẩn hóa trim + lowercase trước khi dùng khóa.
- `LOADTEST_MODE=true` → code `000000`, chỉ dev/load.
- Gửi email trực tiếp trong background task, **không** qua outbox (OTP hết hạn nhanh).
- OTP không log, không lưu plaintext.

## C. Tải sơ đồ ghế

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant R as Redis
  participant DB as PostgreSQL
  C->>S: GET /zones/{id}/seats + X-Admission-Token
  S->>R: GET seats:{zone}
  alt cache hit
    R-->>S: JSON
  else cache miss
    S->>DB: SELECT id,row_label,seat_number,status FROM inventory WHERE zone_id=$1 ORDER BY id
    S->>R: SET EX 2
  end
  S-->>C: {zone_id,seats:[[id,row,seat,available]]}
```

- Chỉ trả ghế của zone; không lộ email/order.
- Cache 2 s; chấp nhận trễ tối đa 2 s (không phải nguồn sự thật).
- FE tự refresh 10 s; Caddy nén.
- Khu 10.000 ghế: một query, một response; không phân trang trong POC.

## D. Giữ chỗ (`POST /orders`) — luồng quan trọng nhất

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant DB as PostgreSQL
  C->>S: POST /orders + adm + buyer + Idempotency-Key
  S->>S: validate token, sale window, zone/event, shape
  S->>DB: BEGIN
  S->>DB: SELECT order theo (email,key)
  alt có, cùng hash
    DB-->>S: order cũ
    S->>DB: COMMIT
    S-->>C: 200 order cũ
  else có, khác hash
    S->>DB: ROLLBACK
    S-->>C: 422 IDEMPOTENCY_MISMATCH
  end
  S->>DB: INSERT quota ... ON CONFLICT DO UPDATE WHERE <= max RETURNING
  alt không có dòng
    S->>DB: ROLLBACK
    S-->>C: 409 QUOTA_EXCEEDED
  end
  S->>DB: SELECT inventory ... FOR UPDATE SKIP LOCKED (ORDER BY id)
  alt thiếu chỗ
    S->>DB: ROLLBACK
    S-->>C: 409 SEAT_UNAVAILABLE / SOLD_OUT
  end
  S->>DB: INSERT orders (expires_at = now()+TTL)
  S->>DB: UPDATE inventory SET held, order_id
  S->>DB: INSERT order_items (price từ zones)
  S->>DB: COMMIT
  S-->>C: 201 order
```

Kiểm tra ngoài transaction:
- `X-Admission-Token` hợp lệ, `typ=adm`.
- `Authorization: Bearer` hợp lệ, `typ=buyer`.
- `now >= sale_opens_at` (dùng `server_time`/DB).
- Zone thuộc event; zone tồn tại.
- Khu ngồi: `seat_ids` 1–4, unique, không `quantity`.
- Khu đứng: `quantity` 1–4, không `seat_ids`.
- Phone khớp `^0[0-9]{9}$`.
- `request_hash` tính từ `{zone_id, phone, seat_ids sorted | quantity}`.

Trong transaction:
1. Replay idempotency.
2. Upsert quota (khóa theo `(event_id,email)`).
3. Khóa inventory:
   - Ngồi: `id = ANY($ids) AND zone_id = $z AND status='available' ORDER BY id FOR UPDATE SKIP LOCKED`.
   - Đứng: `zone_id = $z AND status='available' ORDER BY id LIMIT $n FOR UPDATE SKIP LOCKED`.
4. Nếu thiếu dòng → rollback.
5. Insert order (UUIDv7), update inventory, insert order_items.
6. Commit.

Đồng thời:
- Cùng key: request sau chờ ở bước quota; có thể gặp unique ở insert order → rollback, đọc lại, trả đơn cũ.
- Nếu quota trả `QUOTA_EXCEEDED`, đọc lại theo key trước khi báo lỗi (có thể là replay).
- Không đổi `SKIP LOCKED` thành chờ khóa.
- Thứ tự khóa: quota → inventory (không vòng).

## E. Hủy đơn và nhả chỗ

```mermaid
flowchart TD
  A[POST /orders/{id}/cancel] --> B{BEGIN + SELECT order FOR UPDATE}
  B -->|không pending| C[ROLLBACK 409 ORDER_NOT_PENDING]
  B -->|pending| D[UPDATE inventory held -> available, order_id NULL]
  D --> E[UPDATE quota -= quantity]
  E --> F[UPDATE order = cancelled]
  F --> G[COMMIT 200]
```

Worker hết hạn dùng cùng logic, đặt `expired`:
- Mỗi 10 s; lấy tối đa 100 đơn `pending` quá hạn theo `expires_at`, `FOR UPDATE SKIP LOCKED`.
- Xử lý theo `(event_id, email)` để giảm deadlock.
- Deadlock `40P01` → retry tối đa 3.
- NFR-04: nhả trong 30 s; worker 10 s + batch 100 đủ.

## F. Thanh toán và webhook

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  participant G as Mock gateway
  participant DB as PostgreSQL
  C->>S: POST /orders/{id}/pay
  S-->>C: redirect_url /mock-gateway#t=paytoken
  C->>G: chọn outcome
  G->>S: POST /mock-gateway/complete {pay_token,outcome}
  S->>S: verify pay token; tạo provider_txn_id
  S->>S: POST /payments/webhook (self, HMAC)
  S->>DB: BEGIN; SELECT order FOR UPDATE
  S->>DB: xử lý theo trạng thái; INSERT payment; FULFIL/RECLAIM
  S->>DB: COMMIT
  S-->>C: 202 (complete)
  C->>S: poll GET /orders/{id}
```

Webhook:
- Verify `X-Signature` = hex(HMAC-SHA256(secret, timestamp + "." + raw_body)), lệch ≤ 300 s, constant-time.
- `provider_txn_id` đã tồn tại → 200, không làm gì.
- `failed` → ghi payment failed; đơn vẫn pending.
- `amount != total` → payment `amount_mismatch`; nếu pending: nhả chỗ, trả quota, `needs_refund`, outbox admin. Nếu đã `paid`: giữ `paid`, chỉ ghi payment + outbox admin.
- `pending` (kể cả quá hạn chưa nhả) → `succeeded` + FULFIL.
- `paid`/`needs_refund` → `duplicate` + outbox needs_refund.
- `expired`/`cancelled` → `succeeded` + RECLAIM trong savepoint.

Mock gateway:
- `success` gửi ngay; `fail` gửi failed; `delayed` gửi sau `delay_seconds` (RAM, mất khi restart chấp nhận); `duplicate` gửi cùng txn 3 lần song song.
- Mỗi lần thử tạo `provider_txn_id` mới (trừ duplicate).
- Chỉ mount khi `PAYMENT_PROVIDER=mock`.

## G. FULFIL — cấp vé

Trong transaction webhook:

```text
1. UPDATE inventory SET status='sold'
   WHERE order_id=$o AND status='held'
   RETURNING id;
   -- số dòng phải = orders.quantity; sai -> ROLLBACK + log nghiêm trọng
2. INSERT tickets (id, order_id, inventory_id, status='valid') cho từng inventory
3. UPDATE orders SET status='paid', paid_at=now()
4. INSERT outbox ('tickets_issued', payload)
5. COMMIT
```

- `tickets_one_live_per_seat` chặn vé thứ hai.
- Payload outbox chứa `order_id`, `email`, `event_id`, `ticket_ids`, `view_token`; **không** chứa QR. Worker ký QR tại thời điểm gửi và đính kèm PNG inline nếu đã qua `qr_reveal_at`.
- Email gửi sau commit bởi worker.

## H. RECLAIM — tiền về trễ

Trong `SAVEPOINT`:

```text
1. Cộng lại quota bằng upsert (nếu vượt max -> rollback savepoint).
2. Khu ngồi: khóa đúng inventory trong order_items (phải còn available).
   Khu đứng: khóa quantity chỗ available bất kỳ cùng zone; thay order_items.
3. Đủ chỗ: UPDATE inventory SET held, order_id=$o; FULFIL.
4. Thiếu: ROLLBACK TO SAVEPOINT; order needs_refund; outbox needs_refund.
```

- Không trừ quota lần hai khi thất bại.
- `needs_refund` cần admin xử lý thủ công; outbox báo `ADMIN_EMAIL`.
- Log warning kèm `order_id` (không log PII).

## I. Soát vé

```mermaid
flowchart TD
  A[POST /checkin] --> B[verify staff JWT]
  B --> C[parse QR: T1.payload.sig]
  C -->|sai format/sig| D[invalid_signature]
  C --> E{event khớp?}
  E -->|không| F[wrong_event]
  E -->|có| G[UPDATE tickets SET used WHERE id AND status=valid RETURNING]
  G -->|có dòng| H[accepted]
  G -->|không| I[đọc vé: used/revoked/not_found]
  H --> J[INSERT checkins]
  I --> J
  D --> J
  F --> J
  J --> K[200 result]
```

- Mọi kết quả trả 200 (lỗi nghiệp vụ), trừ lỗi auth/hạ tầng.
- `already_used` trả `first_scan.at`, `first_scan.gate`.
- `checkins.ticket_id` NULL nếu không xác định vé.
- Không quét lại cùng mã trong 3 s ở FE (giảm spam).
- Hai máy quét song song: chỉ một `UPDATE` thắng.

## J. Outbox — gửi email

```mermaid
sequenceDiagram
  participant W as Worker
  participant DB as PostgreSQL
  participant M as SMTP
  loop mỗi 2s
    W->>DB: UPDATE outbox claim 20 (SKIP LOCKED) SET attempts+1, next_attempt
    DB-->>W: rows
    W->>M: gửi email ngoài transaction
    alt thành công
      W->>DB: sent_at=now()
    else lỗi
      W->>DB: last_error, next_attempt_at=now()+2^attempts (cap 1h)
    end
  end
```

- Tối đa 10 lần; sau đó dừng, metric backlog.
- Có thể gửi trùng nếu worker chết giữa chừng; chấp nhận POC.
- `tickets_issued`: link `{PUBLIC_URL}/tickets/{order_id}#t={view_token}`.
- `needs_refund`: gửi `ADMIN_EMAIL`, log warning.

## K. Thống kê

- `GET /admin/stats` yêu cầu staff `admin`.
- Doanh thu = `sum(orders.total)` với `status='paid'`.
- Theo khu: sold/held/available/checked_in.
- `needs_refund_orders` = count đơn `needs_refund`.
- FE poll 5 s; không cache server (hoặc cache 1 s nếu cần).

## Ma trận race

| Race | Cơ chế bảo vệ | Test |
|---|---|---|
| 1 ghế nhiều người | `FOR UPDATE SKIP LOCKED` + status điều kiện | IT-01 |
| Vượt quota | Upsert quota trong transaction | IT-02 |
| Khu đứng tranh nhau | `LIMIT` + lock + rollback all-or-nothing | IT-03 |
| Cùng idempotency key | Unique + đọc lại | IT-04, IT-05 |
| Hết hạn vs webhook | `FOR UPDATE` order; trạng thái quyết định FULFIL/RECLAIM | IT-08, IT-09 |
| Webhook lặp | Unique `provider_txn_id` | IT-07 |
| Quét song song | `UPDATE ... WHERE status='valid'` | IT-12 |
| Hai worker | `SKIP LOCKED`/Lua | IT-16 |
| Redis chết | 503 cho luồng phụ thuộc; token cũ vẫn mua | Chaos |
| Worker chết | Outbox retry; job chạy lại | Chaos |
