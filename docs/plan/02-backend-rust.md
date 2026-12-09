# 02. Backend Rust — chi tiết

Phạm vi: toàn bộ backend từ T02/T03 (đã tách ở `01-foundation.md`) đến T14. Mỗi task giữ ID gốc + subtask.

## Quy ước chung

- Crate: `domain`, `server`, `worker`; `server`/`worker` chỉ phụ thuộc `domain`.
- Mọi handler trả `AppError`; không `unwrap`/`expect`.
- Transaction bao trùm thay đổi trạng thái; không I/O mạng trong transaction.
- `sqlx::query!` + `.sqlx`; `SQLX_OFFLINE=true` khi build.
- Test tranh chấp dùng PostgreSQL + Redis thật.
- Log không chứa OTP/token/QR/PII.

## T05 — OTP và token người mua

**Phụ thuộc:** T03. **Owner:** BE. **Ước lượng:** 1,5 ngày.

### T05.1 Domain OTP

**File:** `api/crates/domain/src/rules/otp.rs`, `api/crates/domain/src/repo/redis/otp.rs`.

**Việc làm**
- Sinh OTP 6 số bằng CSPRNG.
- Hash HMAC-SHA256 với `OTP_SECRET` + `event_id` + `email` + code.
- Lưu Redis hash: `code_hash`, `attempts`, TTL 300 s.
- So sánh constant-time.
- Hàm: `issue`, `verify`, `invalidate`, `can_resend`.
- Không log code/hash.

**Đạt:** unit test hash/verify; không lưu plaintext; TTL đúng.

### T05.2 Route `POST /auth/otp`

**File:** `api/crates/server/src/routes/auth.rs`.

**Việc làm**
- Yêu cầu `X-Admission-Token` (`typ=adm`).
- Validate email (format + normalize).
- Rate limit cơ bản: 1/60 s/email, 5/giờ/email, 20/giờ/IP (dùng helper T12 nếu có; nếu chưa, implement tạm).
- Nếu `LOADTEST_MODE`: code `000000`, không gửi email? Vẫn ghi Redis; có thể bỏ gửi để giảm tải.
- Gửi email background (lettre) — không chặn response; log lỗi.
- Trả 202 dù email tồn tại hay không (chống enumeration).

**Đạt:** Mailpit nhận email; 202; rate limit trả 429.

### T05.3 Route `POST /auth/verify`

- Validate email + code 6 số.
- Verify; sai tăng attempts; >=5 xóa key; đúng xóa key.
- Cấp buyer JWT 30 phút: `sub=email`, `sid`, `eid`.
- Trả `{token, expires_at}`.
- Sai/hết hạn → 400 `OTP_INVALID`.

**Đạt:** IT-14; token dùng được cho route bảo vệ.

### T05.4 Email OTP

**File:** `api/crates/server/src/email.rs` hoặc `domain` nếu dùng chung.

**Việc làm**
- `lettre` async; SMTP config; TLS.
- Template tiếng Việt ngắn: mã, hạn 5 phút, không chia sẻ.
- Không đính link/token.
- Timeout gửi; lỗi log không PII.

**Đạt:** email đúng trong Mailpit; không lỗi khi SMTP chậm.

### T05.5 Dev admission endpoint (tạm)

- `POST /dev/admission` chỉ mount khi `APP_ENV=dev`.
- Body `{event_id, sid?}`; cấp adm token 15 phút.
- Không thêm OpenAPI public; ghi chú xóa ở T11.
- Test: production không có route.

**Đạt:** T05–T10 test được trước khi có queue.

### T05.6 Test OTP

- Unit: hash, verify, attempts, TTL, resend.
- Integration: OTP đúng/sai 5 lần; Mailpit; rate limit.
- IT-14.

**Đạt:** test xanh; không log OTP.

### T05.7 Cập nhật docs/index

- `04-api-contracts.md` nếu có khác; route index; tracker.

**Đạt:** index khớp.

---

## T06 — Seat map API (phần BE)

**Phụ thuộc:** T04, T05 (dev admission token). **Owner:** BE. **Ước lượng:** 0,5 ngày. Phần UI nằm ở `03-frontend-nextjs.md` T06.

### T06.B1 — Route `GET /zones/{id}/seats`

**File:** `api/crates/server/src/routes/zones.rs`, `api/crates/domain/src/repo/pg/zones.rs`.

**Việc làm**
- Yêu cầu admission token (tạm dùng dev admission ở T05; T11 thay bằng queue token).
- Query một lần:
  ```sql
  SELECT id, row_label, seat_number,
         CASE WHEN status='available' THEN 1 ELSE 0 END AS available
  FROM inventory WHERE zone_id=$1 ORDER BY id;
  ```
- Trả tuple `[inventory_id, row_label, seat_number, available]` đúng OpenAPI `SeatMap`.
- Zone không tồn tại → 404.
- Không trả order/email.

**Đạt:** response khớp OpenAPI; 10.000 ghế trong một response.

### T06.B2 — Cache Redis 2 giây

- Key `seats:{zone_id}`; JSON; `SET EX 2`.
- Cache miss → query → set.
- Không cache lỗi.
- Redis lỗi: bỏ qua cache, đọc DB (degraded) hoặc 503? Chọn đọc DB + log warning vì seat map không phải nguồn sự thật.
- Test TTL/refresh.

**Đạt:** cache hit sau request đầu; dữ liệu trễ ≤2 s.

### T06.B3 — Nén và kích thước

- Caddy nén; kiểm tra response size 10k ghế.
- Không phân trang POC.
- Đo thời gian query/cache.

**Đạt:** p95 < 200 ms (nội bộ) cho 10k ghế.

### T06.B4 — Test

- Test route: zone đúng, 404, thiếu token 403.
- Test cache: hit/miss/TTL.
- Test response shape tuple.

**Đạt:** test xanh; FE T06 dùng được.

---

## T07 — Giữ chỗ (task quan trọng nhất)

**Phụ thuộc:** T05, T06 (seat data). **Owner:** BE. **Ước lượng:** 3 ngày. **Bắt buộc review người.**

### T07.1 Domain model order/hold

**File:** `domain/src/model/{order,inventory}.rs`, `domain/src/rules/hold.rs`.

**Việc làm**
- Enum `OrderStatus`, `InventoryStatus`; chuyển đổi string an toàn.
- `HoldRequest` đã validate: zone, phone, seat_ids/quantity.
- `request_hash` SHA-256 canonical (sort seat_ids; bỏ qua thứ tự).
- Hàm thuần validate shape theo `ZoneKind`.
- Test UT-05, UT-12, UT-13.

**Đạt:** unit test xanh; hash ổn định.

### T07.2 Repo đọc order theo idempotency

**File:** `domain/src/repo/pg/orders.rs`.

**Việc làm**
- `find_by_key(conn, event, email, key)`.
- So khớp `request_hash`; trả enum `Replay(order) | Mismatch | None`.
- `get_for_buyer(conn, order_id, email)` trả 404 nếu sai chủ.
- `get_items`.

**Đạt:** test replay/mismatch.

### T07.3 Quota upsert

- Hàm `reserve_quota(conn, event, email, n, max)` dùng upsert trong đặc tả.
- Trả `Ok(quantity)` hoặc `QuotaExceeded`.
- Không tách transaction; nhận `&mut PgConnection`.
- Test 4 max; race IT-02.

**Đạt:** race 10 đơn song song không vượt 4.

### T07.4 Lock inventory

- `lock_seated(conn, zone, ids)`:
  ```sql
  SELECT id FROM inventory
  WHERE id = ANY($1) AND zone_id=$2 AND status='available'
  ORDER BY id FOR UPDATE SKIP LOCKED;
  ```
- `lock_standing(conn, zone, n)` với `LIMIT`.
- Trả `Vec<i64>`; so số lượng; thiếu → lỗi domain tương ứng (`SEAT_UNAVAILABLE` kèm missing ids; `SOLD_OUT`).
- Không đổi `SKIP LOCKED`.

**Đạt:** IT-01, IT-03.

### T07.5 Tạo order

- `INSERT orders` UUIDv7, `expires_at = now() + make_interval(secs => $ttl)`, `total` tính từ zone price * quantity (một zone).
- Bắt `23505` unique `(email,key)` → rollback + đọc lại.
- `UPDATE inventory SET status='held', order_id=$o WHERE id=ANY($ids) AND status='available' RETURNING id`; phải đủ.
- `INSERT order_items` giá từ `zones.price` (một query).
- Commit.
- Nếu quota lỗi, đọc lại theo key trước khi trả `QUOTA_EXCEEDED`.

**Đạt:** order + items + inventory held đúng; total đúng.

### T07.6 Route `POST /orders`

**File:** `server/src/routes/orders.rs`.

**Việc làm**
- Extractors: `AdmissionToken`, `BuyerToken`, `Idempotency-Key`.
- Validate ngoài transaction: sale window (`now >= sale_opens_at`), event, zone kind, shape, phone.
- Gọi `create_hold` trong một transaction.
- Trả 201 mới / 200 replay.
- Map lỗi: 403 NOT_ADMITTED/SALE_NOT_OPEN, 409 SEAT_UNAVAILABLE/SOLD_OUT/QUOTA_EXCEEDED, 422 mismatch.
- `details.seat_ids` cho SEAT_UNAVAILABLE.
- Không log email/phone.

**Đạt:** IT-01..IT-05; response khớp OpenAPI.

### T07.7 Route `GET /orders/{id}` và cancel

- `GET`: buyer token; đúng email; trả order + items + `server_time`; 404 sai chủ.
- `POST /cancel`: transaction; `SELECT order FOR UPDATE`; chỉ pending; nhả inventory held, trừ quota, set cancelled; 409 nếu không pending.
- Dùng chung hàm release với T08.
- Test cancel; cancel hai lần.

**Đạt:** countdown data đúng; cancel nhả ngay.

### T07.8 Error/edge cases

- Sale chưa mở → 403.
- Zone không thuộc event → 404/400 (chọn 404).
- Khu ngồi gửi quantity hoặc ngược lại → 400.
- Seat ids trùng/ngoài zone → 400/409.
- Quota 0 hoặc âm → 400.
- Idempotency key sai format → 400.
- Body >64KB → 413.

**Đạt:** test từng case.

### T07.9 Test và review

- IT-01..IT-05; I1–I5.
- Test idempotency replay 5 song song.
- Review người: transaction, lock order, rollback, error mapping, PII.
- Ghi quyết định: giữ quota 0; UUIDv7; retry deadlock.

**Đạt:** gate P1 phần hold; review APPROVE.

---

## T08 — Nhả chỗ quá hạn + checkout BE

**Phụ thuộc:** T07. **Owner:** BE. **Ước lượng:** 1,5 ngày.

### T08.1 Hàm release dùng chung

**File:** `domain/src/repo/pg/orders.rs`, `domain/src/rules/release.rs`.

**Việc làm**
- `release_order(conn, order_id, new_status)`:
  - `SELECT ... FOR UPDATE`; kiểm pending.
  - `UPDATE inventory SET available, order_id=NULL WHERE order_id=$o AND status='held'`.
  - `UPDATE purchase_quota SET quantity = quantity - $n WHERE event_id=$e AND email=$m`.
  - `UPDATE orders SET status=$new`.
- Dùng cho cancel và expiry.
- Idempotent: nếu đã expired/cancelled, không làm gì. Không dùng `GREATEST(...,0)` để tránh che bug; nếu quantity âm, CHECK 0..4 sẽ fail và transaction rollback.

**Đạt:** cancel + expiry dùng cùng code; test.

### T08.2 Worker expiry loop

**File:** `worker/src/jobs/expiry.rs`.

**Việc làm**
- Interval 10 s (`MissedTickBehavior::Skip`).
- Mỗi vòng một transaction:
  ```sql
  SELECT id,event_id,email,quantity FROM orders
  WHERE status='pending' AND expires_at < now()
  ORDER BY expires_at LIMIT 100
  FOR UPDATE SKIP LOCKED;
  ```
- Xử lý theo `(event_id,email)`; gọi release.
- Deadlock `40P01` retry 3; lỗi khác log, tiếp tục.
- Log số đơn, thời gian.
- Graceful shutdown.

**Đạt:** IT-06; NFR-04 <30 s; hai worker (IT-16 phần nhả).

### T08.3 Metrics worker

- `expiry_orders_total`, `expiry_duration_seconds`, `expiry_errors_total`.
- Log cảnh báo nếu batch đầy 100 liên tục (tồn đọng).

**Đạt:** metrics xuất hiện.

### T08.4 `server_time` và countdown

- `GET /orders/{id}` trả `server_time` từ DB (hoặc app UTC đồng bộ).
- `expires_at` UTC RFC3339.
- Test lệch giờ client (FE test).

**Đạt:** countdown dùng server_time; không dùng giờ máy khách.

### T08.5 Cancel route hoàn chỉnh

- Đã có T07.7; bổ sung test không pending, đã expired, sai chủ.
- Trả order sau cancel.

**Đạt:** test xanh.

### T08.6 Test IT-06/IT-16

- Tạo order hết hạn; chạy job; assert inventory available, quota trả, order expired.
- Chạy 2 worker song song; assert không nhả hai lần (quantity không âm, I5).
- I1–I5.

**Đạt:** gate P1.

---

## T09 — Webhook + cổng giả lập (task quan trọng)

**Phụ thuộc:** T08. **Owner:** BE. **Ước lượng:** 3 ngày. **Bắt buộc review người.**

### T09.1 HMAC verify

**File:** `server/src/http/webhook_signature.rs` hoặc `auth/hmac.rs`.

**Việc làm**
- Đọc raw body `Bytes` trước JSON.
- `hex(HMAC_SHA256(secret, timestamp + "." + raw_body))`.
- Constant-time; timestamp lệch ≤300 s.
- Test UT-03; IT-11.

**Đạt:** sai chữ ký/5 phút → 401, không đổi dữ liệu.

### T09.2 Domain payment xử lý

**File:** `domain/src/rules/payment.rs`, `domain/src/repo/pg/payments.rs`.

**Việc làm**
- `process_webhook(conn, payload)` trong transaction.
- `SELECT order FOR UPDATE`.
- Dedupe `provider_txn_id`; insert payment.
- Nhánh: failed; amount mismatch; pending → FULFIL; paid/needs_refund → duplicate; expired/cancelled → RECLAIM.
- Trả kết quả enum để route map 200.
- Không gọi email/Redis.

**Đạt:** IT-07..IT-10.

### T09.3 FULFIL

**File:** `domain/src/repo/pg/orders.rs`, `tickets.rs`.

**Việc làm**
- `UPDATE inventory SET sold WHERE order_id=$o AND status='held' RETURNING id`.
- Assert count = quantity; nếu sai rollback + log nghiêm trọng.
- Insert tickets UUIDv7, status valid.
- Update order paid, paid_at.
- Insert outbox `tickets_issued` payload (chưa có QR).
- Test I1/I4.

**Đạt:** đơn paid đủ vé; không bán trùng.

### T09.4 RECLAIM

**File:** `domain/src/rules/payment.rs`.

**Việc làm**
- Savepoint.
- Cộng quota; nếu vượt max → rollback savepoint.
- Ngồi: lock đúng inventory trong order_items còn available; đứng: lock quantity available cùng zone; thay order_items.
- Đủ → held + FULFIL; thiếu → needs_refund + outbox.
- Không trừ quota lần hai.
- Test IT-08, IT-09, IT-10.

**Đạt:** tiền về trễ xử lý đúng.

### T09.5 Route webhook

- `POST /api/v1/payments/webhook`; verify HMAC; parse; gọi domain; 200 mọi kết quả nghiệp vụ; 401 lỗi chữ ký; 400 JSON sai.
- Không log raw payload; log `order_id`, `provider_txn_id` (không PII).

**Đạt:** IT-11; OpenAPI khớp.

### T09.6 Mock gateway

**File:** `server/src/routes/mock_gateway.rs`, `orders/pay`.

**Việc làm**
- `POST /orders/{id}/pay`: buyer; order pending + chưa hết hạn; cấp pay token `typ=pay`, `oid`, exp = order.expires_at; trả `redirect_url=/mock-gateway#t=...`.
- `POST /mock-gateway/complete`: verify pay token; outcome; tạo `provider_txn_id`; gửi self webhook đã ký.
  - success/fail ngay.
  - delayed: `tokio::spawn` sleep; mất khi restart chấp nhận.
  - duplicate: 3 lần cùng txn song song.
- Chỉ mount khi `PAYMENT_PROVIDER=mock`.
- Không cho outcome lạ; delay 1..900.

**Đạt:** 4 outcome hoạt động; duplicate chỉ 1 payment/vé.

### T09.7 Test thanh toán

- IT-07..IT-11.
- Test pay token hết hạn/sai typ.
- Test amount mismatch nhả ghế + quota.
- Test webhook sau expired.
- I1–I5.

**Đạt:** gate P2 phần payment.

### T09.8 Review và docs

- Review người: transaction, dedupe, FULFIL/RECLAIM, savepoint, HMAC.
- Cập nhật OpenAPI response cụ thể nếu cần.
- Tracker.

**Đạt:** review APPROVE.

---

## T10 — Vé, QR, email, outbox

**Phụ thuộc:** T09. **Owner:** BE. **Ước lượng:** 2 ngày.

### T10.1 QR sign/verify

**File:** `domain/src/rules/qr.rs`.

**Việc làm**
- Key Ed25519 từ `QR_SIGNING_KEY` base64 32 byte.
- Format `T1.<payload>.<sig>`; payload JSON `{t,e}`, b64url không padding.
- Sign/verify; kiểm event; lỗi enum.
- Test UT-01/UT-02/IT-13.

**Đạt:** QR đúng; sửa 1 ký tự fail.

### T10.2 Route `GET /orders/{id}/tickets`

- Auth `view` hoặc `buyer`; đúng order.
- Join tickets + inventory + zones.
- `qr = null` nếu `now < qr_reveal_at`; ngược lại ký.
- Vé `used` vẫn trả; `revoked` trả.
- 404 sai chủ.
- Test E2E-07.

**Đạt:** không lộ QR trước reveal.

### T10.3 View token + email payload

- Khi FULFIL: tạo view token `typ=view`, `oid`, exp `starts_at + 7d`.
- Outbox `tickets_issued` payload: `order_id`, `email`, `event_id`, `ticket_ids`, `view_token`.
- Không chứa QR.
- Test token đọc đúng order; sai order 404.

**Đạt:** email link mở được vé.

### T10.4 Worker outbox

**File:** `worker/src/jobs/outbox.rs`, `worker/src/email.rs`.

**Việc làm**
- Interval 2 s.
- Claim 20 bằng một `UPDATE ... RETURNING` (đặc tả).
- Gửi ngoài transaction.
- Thành công `sent_at`; lỗi `last_error`, backoff `2^attempts` (cap 1h), max 10.
- Log/metric; không log token.
- Graceful shutdown.

**Đạt:** email vé gửi trong 1 phút; retry khi SMTP lỗi.

### T10.5 Email templates

- `tickets_issued`: tên event, danh sách ghế, link `{PUBLIC_URL}/tickets/{order_id}#t={view_token}`.
- `needs_refund`: thông tin đơn, số tiền, lý do; gửi `ADMIN_EMAIL`.
- Tiếng Việt; plain text + HTML đơn giản; escape.
- Không đính QR.

**Đạt:** email đúng, không lộ token ra log.

### T10.6 Test T10

- Unit QR; integration outbox; Mailpit; view token; reveal.
- E2E-01/02/07 (phối hợp FE).

**Đạt:** mua trọn luồng nhận email.

### T10.7 Docs/index

- Cập nhật route/entity/test index; tracker.

**Đạt:** index khớp.

---

## T11 — Hàng chờ

**Phụ thuộc:** T05. **Owner:** BE. **Ước lượng:** 2 ngày.

### T11.1 Redis queue model

**File:** `domain/src/repo/redis/queue.rs`.

**Việc làm**
- Keys: `q:{eid}:seq`, `waiting`, `seen`, `active`.
- Lua `join`: nếu có trong waiting/active → giữ; nếu không ZADD INCR.
- Lua `status`: active → token data; waiting → rank + seen; không có → none.
- Lua `admit`: xóa active hết hạn; xóa waiting stale >60 s; chuyển N.
- TTL/expiry token 15 phút.
- Test script bằng Redis thật.

**Đạt:** atomic; reload giữ vị trí.

### T11.2 Route queue

- `POST /queue/join` `{event_id, sid?}` → `{sid}`.
- `GET /queue/status` → waiting/admitted/404.
- Trước sale: join được, không admit.
- `poll_after_ms` 5000 ± 1000.
- Rate limit join/status (T12).
- Redis lỗi → 503.

**Đạt:** US-01; IT-15.

### T11.3 Worker admit

- Interval 1 s; Lua; `QUEUE_ADMIT_PER_SECOND`, `QUEUE_MAX_ACTIVE`.
- Log/metric số admit; lỗi Redis không chết loop.
- Test active đầy → không thêm.

**Đạt:** IT-15.

### T11.4 Guard admission

- Middleware/extractor kiểm `X-Admission-Token` cho `/auth/otp`, `/zones/{id}/seats`, `POST /orders`.
- Token `typ=adm`, exp; không tra Redis.
- Thiếu → 403 NOT_ADMITTED.
- Test.

**Đạt:** không có token không gọi được.

### T11.5 Xóa dev admission

- Xóa route `/dev/admission` và test tương ứng.
- Cập nhật docs/OpenAPI nếu có.

**Đạt:** route không tồn tại.

### T11.6 `ZREM active` sau paid

- Sau khi order paid commit, `ZREM q:{eid}:active sid` best-effort.
- Lỗi Redis chỉ log, không rollback đơn.

**Đạt:** giải phóng slot; không ảnh hưởng đơn.

### T11.7 Test queue

- IT-15; reload; stale removal; Redis down; token expire.
- Manual: 2 tab.

**Đạt:** gate P3 phần queue.

---

## T12 — Rate limit

**Phụ thuộc:** T11. **Owner:** BE. **Ước lượng:** 1 ngày.

### T12.1 Redis fixed window

**File:** `domain/src/repo/redis/rate_limit.rs`.

**Việc làm**
- `INCR` + `EXPIRE` (Lua atomic); key `rl:{scope}:{key}:{window}`.
- Trả count/ttl.
- Helper `enforce(limit, window)`.
- Test.

**Đạt:** đúng cửa sổ; không race.

### T12.2 Áp dụng bảng

- `/queue/join` 10/phút/IP.
- `/queue/status` 30/phút/sid.
- `/auth/otp` 1/60 s/email, 5/giờ/email, 20/giờ/IP.
- `/auth/verify` 5 sai/mã (đã ở T05).
- `/orders` 10/phút/email.
- `/staff/login` 5/phút/IP.
- Trả 429 + `Retry-After`.

**Đạt:** test từng dòng.

### T12.3 IP tin cậy

- Lấy `X-Real-IP` do Caddy đặt; nếu chạy local không Caddy, fallback `ConnectInfo` và cảnh báo.
- Không đọc `X-Forwarded-For` từ client.
- Test header giả không qua Caddy.

**Đạt:** không bypass bằng header.

### T12.4 LOADTEST_MODE

- Tắt giới hạn IP khi `LOADTEST_MODE=true`; vẫn giữ email nếu có.
- Log cảnh báo khi bật.
- Guard production/mailpit.

**Đạt:** load test không bị 429 IP; OTP vẫn 000000.

### T12.5 Test rate limit

- Unit + integration; 429 body/header.
- Không ảnh hưởng luồng thành công.

**Đạt:** gate P3.

---

## T13 — Soát vé

**Phụ thuộc:** T10. **Owner:** BE. **Ước lượng:** 1,5 ngày.

### T13.1 Staff login

- `POST /staff/login`; Argon2 verify trong `spawn_blocking`; rate limit 5/phút/IP.
- Trả `{token, role}` 12 h.
- Sai user/pass → 401 generic.
- Test.

**Đạt:** admin/gate login; hash seed đúng.

### T13.2 QR check-in domain

**File:** `domain/src/rules/checkin.rs`, `repo/pg/{tickets,checkins}.rs`.

**Việc làm**
- Parse QR; verify; event check.
- `UPDATE tickets SET used, used_at WHERE id=$t AND status='valid' RETURNING`.
- Nếu không dòng: đọc ticket → already_used/revoked/not_found.
- Insert checkin mọi kết quả; `ticket_id` NULL nếu không xác định.
- Trả result + ticket + first_scan.

**Đạt:** IT-12, IT-13.

### T13.3 Route checkin

- Staff token; body `{qr, gate, device_id}`.
- Business rejections vẫn 200.
- Auth lỗi 401/403.
- Không log QR.

**Đạt:** OpenAPI khớp.

### T13.4 First scan info

- Với already_used, query checkin accepted đầu tiên (scanned_at, gate).
- Index `checkins_ticket`.
- Test.

**Đạt:** FE hiển thị đúng.

### T13.5 Test T13

- IT-12/13; parallel scan; invalid QR; wrong event; revoked.
- p95 checkin (đo sơ bộ).

**Đạt:** gate P3.

### T13.6 Docs/index

- Route/entity/test index; tracker.

**Đạt:** index khớp.

---

## T14 — Doanh số

**Phụ thuộc:** T09. **Owner:** BE. **Ước lượng:** 0,5–1 ngày.

### T14.1 Query stats

**File:** `domain/src/repo/pg/stats.rs`.

**Việc làm**
- Doanh thu paid; needs_refund count.
- Theo zone: sold/held/available/checked_in.
- Một query aggregate; index phù hợp.
- `checked_in` join tickets used.

**Đạt:** số khớp query trực tiếp.

### T14.2 Route admin stats

- Staff token; role admin; gate → 403.
- Trả JSON OpenAPI.
- Test role.

**Đạt:** T14 AC.

### T14.3 Cache/refresh

- Không cache hoặc cache 1 s; FE poll 5 s.
- Nếu cache, key theo event; TTL ngắn.
- Test số thay đổi sau khi mua.

**Đạt:** số cập nhật ≤5 s.

### T14.4 Test

- Seed nhỏ; mua/held/cancel; check số.
- Role gate 403.
- I1–I5.

**Đạt:** gate P3.

---

## Gate P1–P3 (BE)

| Gate | Điều kiện |
|---|---|
| P1 | T05/T07/T08 xong; IT-01..IT-06; review T07 |
| P2 | T09/T10 xong; IT-07..IT-11; email; review T09 |
| P3 | T11–T14 xong; IT-12..IT-16; E2E phối hợp |

## Review focus

### T07
- Transaction có bao đúng quota + inventory + order + items?
- Lock order có nhất quán? `SKIP LOCKED` còn nguyên?
- Replay idempotency có đọc lại sau unique/quota?
- Có gọi Redis/email trong transaction?
- `total` lấy từ DB, không từ client?
- Sai chủ trả 404?
- Test 1.000 song song thật chưa?

### T09
- HMAC trên raw body, constant-time, timestamp?
- Dedupe `provider_txn_id` trước khi FULFIL?
- FULFIL assert đủ số dòng?
- RECLAIM savepoint, không trừ quota hai lần?
- Amount mismatch nhả ghế đúng?
- Webhook lặp không tạo vé/outbox thừa?
- Pay token đúng order/hạn?

## Lệnh kiểm tra BE

```bash
cd api
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
SQLX_OFFLINE=true cargo build --release
cargo sqlx prepare --workspace -- --all-targets   # khi schema/query đổi
cargo audit
```
