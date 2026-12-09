# 04. Hợp đồng API

Đặc tả máy đọc: `api-spec/openapi.yaml` (OpenAPI 3.1). Tài liệu này giải thích ngữ nghĩa, quy ước và các điểm OpenAPI chưa diễn đạt hết. Khi lệch, OpenAPI thắng.

## Quy ước chung

| Chủ đề | Quy ước |
|---|---|
| Base path | `/api/v1` |
| Định dạng | JSON UTF-8 |
| Thời gian | RFC 3339 UTC (`2026-12-08T10:00:00Z`) |
| ID | Chuỗi UUID hoặc số nguyên tùy tài nguyên |
| Tiền | Số nguyên VND |
| Lỗi | `{"error":{"code":"...","message":"...","details":{...}}}` |
| Request ID | Server sinh/echo `X-Request-Id`; log kèm |
| Auth | Bearer JWT trong `Authorization`; admission token trong `X-Admission-Token` |
| Health | `/healthz`, `/readyz` ngoài `/api/v1`, không public qua Caddy |
| Metrics | `/metrics`, chỉ nội bộ |

## Token

JWT HS256, khóa `JWT_SECRET`. Server **luôn** kiểm tra `typ`.

| typ | Claims | Hạn | Cấp khi | Dùng cho |
|---|---|---|---|---|
| `adm` | `sid`, `eid` | 15 phút | Đến lượt trong hàng chờ | Header `X-Admission-Token` ở OTP, seat map, tạo đơn |
| `buyer` | `sub=email`, `sid`, `eid` | 30 phút | OTP đúng | Bearer cho đơn, vé |
| `pay` | `oid` | đến `orders.expires_at` | `POST /orders/{id}/pay` | Trang mock gateway |
| `view` | `oid` | đến `starts_at + 7 ngày` | Gửi email vé | Xem vé, không cần OTP lại |
| `staff` | `sub=staff_id`, `role`, `tid` | 12 giờ | `POST /staff/login` | Check-in, stats, quản lý sự kiện |
| `cust` | `sub=email` | 24 giờ | `POST /customer/verify` | Xem đơn/vé của mình, gửi lại email |

Quy tắc:
- Token sai `typ` → 401 `UNAUTHORIZED`.
- Token hết hạn → 401.
- Đơn chỉ đọc/sửa bởi đúng email trong buyer token; sai chủ trả **404** (không lộ tồn tại).
- View token chỉ đọc đúng `order_id` trong `oid`.
- Pay token chỉ dùng cho mock gateway; không mở quyền đọc đơn.

## Mã lỗi

| HTTP | `code` | Khi nào | `message` hiển thị |
|---|---|---|---|
| 400 | `VALIDATION` | Dữ liệu sai | Thông tin chưa hợp lệ. |
| 401 | `UNAUTHORIZED` | Thiếu/sai/hết hạn token | Phiên đã hết, vui lòng xác thực lại. |
| 403 | `NOT_ADMITTED` | Thiếu admission token | Bạn chưa đến lượt. |
| 403 | `SALE_NOT_OPEN` | Trước `sale_opens_at` | Chưa đến giờ mở bán. |
| 404 | `NOT_FOUND` | Không thấy tài nguyên hoặc sai chủ | Không tìm thấy. |
| 409 | `SEAT_UNAVAILABLE` | Ghế đã bị lấy; `details.seat_ids` | Ghế bạn chọn vừa có người giữ. |
| 409 | `SOLD_OUT` | Khu đứng không đủ số lượng | Khu này không còn đủ vé. |
| 409 | `QUOTA_EXCEEDED` | Vượt 4 vé | Mỗi email mua tối đa 4 vé. |
| 409 | `ORDER_NOT_PENDING` | Hủy/trả đơn không còn pending | Đơn không còn hiệu lực. |
| 422 | `IDEMPOTENCY_MISMATCH` | Cùng key, khác nội dung | Yêu cầu bị trùng, vui lòng thử lại. |
| 400 | `OTP_INVALID` | Sai/hết hạn OTP | Mã không đúng hoặc đã hết hạn. |
| 429 | `RATE_LIMITED` | Vượt giới hạn; kèm `Retry-After` | Bạn thao tác quá nhanh. |
| 503 | `SERVICE_UNAVAILABLE` | DB/Redis lỗi, hết pool | Hệ thống đang bận, thử lại sau. |

`details` là object tùy lỗi; FE chỉ hiển thị `message` và dùng `code` để xử lý.

## Rate limit

Redis, cửa sổ cố định. IP lấy từ `X-Real-IP` do Caddy đặt; không tin header client.

| Endpoint | Giới hạn | Khóa |
|---|---|---|
| `POST /queue/join` | 10/phút/IP | IP |
| `GET /queue/status` | 30/phút/sid | sid |
| `POST /auth/otp` | 1/60 s/email; 5/giờ/email; 20/giờ/IP | email + IP |
| `POST /auth/verify` | 5 lần sai/mã | email |
| `POST /orders` | 10/phút/email | email |
| `POST /staff/login` | 5/phút/IP | IP |
| `POST /checkin` | (không bắt buộc POC) | staff |

`LOADTEST_MODE=true` tắt giới hạn theo IP; vẫn giữ giới hạn theo email nếu có thể. Giới hạn IP có thể nới qua config vì mạng di động dùng chung IP.

## Idempotency

- `POST /orders` bắt buộc header `Idempotency-Key` (UUID).
- Khóa duy nhất theo `(email, Idempotency-Key)`.
- `request_hash = SHA-256({zone_id, phone, seat_ids sorted | quantity})`.
- Cùng key + cùng hash → trả 200 đơn cũ.
- Cùng key + khác hash → 422 `IDEMPOTENCY_MISMATCH`.
- FE sinh key mới khi lựa chọn thay đổi; bấm lại cùng lựa chọn dùng key cũ.

## Danh mục endpoint

### Queue

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/queue/join` | — | Vào hàng, trả `sid` |
| GET | `/queue/status` | — | Vị trí hoặc admission token |

`POST /queue/join` body `{event_id, sid?}`; nếu `sid` đã waiting/active thì giữ nguyên. Response `{sid}`.

`GET /queue/status?event_id&sid`:
```json
{"state":"waiting","position":42,"poll_after_ms":5300}
{"state":"admitted","admission_token":"...","admission_expires_at":"..."}
```
Không có sid → 404; client join lại. Trước `sale_opens_at` cho join nhưng không admit.

### Auth

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/auth/otp` | `adm` | Gửi OTP 6 số |
| POST | `/auth/verify` | `adm` | Đổi OTP lấy buyer token |

`/auth/otp` body `{email}` → 202. Rate limit theo bảng; resend 60 s.
`/auth/verify` body `{email, code}` → `{token, expires_at}`. Sai 5 lần hủy mã.

### Event & seat map

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | `/events` | — | Danh sách sự kiện published của tenant (`?tenant=my-dinh`) |
| GET | `/events/{id}` | — | Event + mô tả/ảnh + lineup/gallery/FAQ + zones + available + server_time |
| GET | `/zones/{id}/seats` | `adm` | Sơ đồ ghế dạng nén |

`Event.zones[]` gồm `id, code, name, kind, price, available`.

`SeatMap`:
```json
{"zone_id":1,"seats":[[1001,"R01",1,1],[1002,"R01",2,0]]}
```
Mỗi phần tử `[inventory_id, row_label, seat_number, availableFlag]`. Cache Redis 2 giây. Khu 10.000 ghế trả một lần; Caddy nén.

### Orders

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/orders` | `adm` + `buyer` | Giữ chỗ |
| GET | `/orders/{id}` | `buyer` | Trạng thái + countdown |
| POST | `/orders/{id}/cancel` | `buyer` | Hủy, nhả ghế ngay |
| POST | `/orders/{id}/pay` | `buyer` | Tạo pay token + redirect |
| GET | `/orders/{id}/tickets` | `view` hoặc `buyer` | Danh sách vé + QR |

`POST /orders` body:
```json
{"zone_id":1,"phone":"0912345678","seat_ids":[1001,1002]}
{"zone_id":5,"phone":"0912345678","quantity":2}
```
- Khu ngồi: `seat_ids` 1–4, unique; **không** gửi `quantity`.
- Khu đứng: `quantity` 1–4; **không** gửi `seat_ids`.
- Sai loại → 400 `VALIDATION`.
- Trước giờ mở bán → 403 `SALE_NOT_OPEN`.
- Thiếu admission → 403 `NOT_ADMITTED`.
- Thiếu/sai buyer → 401.
- 201 khi tạo mới; 200 khi replay cùng key.

`Order`:
```json
{"id":"...","status":"pending","total":5000000,"quantity":2,
 "expires_at":"...","server_time":"...",
 "items":[{"inventory_id":1001,"row_label":"R01","seat_number":1,"price":2500000}]}
```

`GET /orders/{id}` trả 404 nếu không đúng email. `cancel` chỉ pending; nếu không → 409 `ORDER_NOT_PENDING`.

`POST /orders/{id}/pay` → `{redirect_url:"/mock-gateway#t=<pay token>"}`. Token đặt trong fragment để không vào access log.

`GET /orders/{id}/tickets` → `Ticket[]`:
```json
{"id":"...","zone_name":"Khán đài A","row_label":"R01","seat_number":1,
 "status":"valid","qr":"T1....","qr_reveal_at":"..."}
```
`qr = null` trước `qr_reveal_at`. Sau reveal mới ký/trả QR. Vé `used` vẫn trả nhưng FE làm mờ.

### Mock gateway

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/mock-gateway/complete` | pay token trong body | Mô phỏng kết quả |

Body `{pay_token, outcome: success|fail|delayed|duplicate, delay_seconds?}` → 202.
- `success`: gửi webhook ngay.
- `fail`: webhook `status=failed`.
- `delayed`: gửi sau `delay_seconds` (task trong RAM; mất khi restart là chấp nhận được).
- `duplicate`: gửi cùng `provider_txn_id` 3 lần song song.
Mỗi lần thử tạo `provider_txn_id` mới (trừ duplicate).

Chỉ bật khi `PAYMENT_PROVIDER=mock`. Trang hiển thị băng "Bản thử nghiệm, không thu tiền thật".

### Payment webhook

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/payments/webhook` | HMAC | Xử lý kết quả thanh toán |

Headers `X-Signature: hex(HMAC_SHA256(secret, timestamp + "." + raw_body))`, `X-Timestamp` (unix giây). Lệch quá 300 s → 401. So sánh constant-time.

Body `{provider_txn_id, order_id, amount, status: succeeded|failed}`.
- `provider_txn_id` đã có → 200, không làm gì.
- `status=failed` → ghi payment failed; đơn vẫn pending.
- `amount != order.total` → payment `amount_mismatch`; nếu pending: nhả chỗ, trả quota, `needs_refund`, outbox admin.
- Đơn pending (kể cả quá hạn chưa nhả) → `succeeded` + FULFIL.
- Đơn paid/needs_refund → `duplicate` + outbox needs_refund.
- Đơn expired/cancelled → `succeeded` + RECLAIM (savepoint).

### Staff & check-in

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| POST | `/staff/login` | — | Đăng nhập staff |
| POST | `/checkin` | `staff` | Quét QR |
| GET | `/admin/stats` | `staff` role `admin` | Doanh số |

`/staff/login` body `{username,password}` → `{token, role}`. Rate limit 5/phút/IP.

`/checkin` body `{qr, gate, device_id}`. **Lỗi nghiệp vụ trả 200**:
```json
{"result":"accepted","ticket":{...}}
{"result":"already_used","ticket":{...},"first_scan":{"at":"...","gate":"G1"}}
{"result":"invalid_signature"}
```
`result` ∈ `accepted|already_used|revoked|invalid_signature|wrong_event|not_found`. Ghi `checkins` cho mọi kết quả.

`/admin/stats`:
```json
{"revenue":125000000,"needs_refund_orders":0,"duplicate_scans":0,
 "zones":[{"code":"A","sold":100,"held":2,"available":9898,"checked_in":50}]}
```
Role `gate` → 403.

### Health & metrics

| Method | Path | Mô tả |
|---|---|---|
| GET | `/healthz` | 200 nếu process sống |
| GET | `/readyz` | 200 nếu DB + Redis OK; 503 nếu không |
| GET | `/metrics` | Prometheus; chỉ nội bộ |

Không public qua Caddy. Compose healthcheck dùng `/healthz` (server) và endpoint riêng.

### Dev-only (tạm thời)

| Method | Path | Điều kiện | Mục đích |
|---|---|---|---|
| POST | `/dev/admission` | `APP_ENV=dev` | Cấp adm token để làm T05–T10 trước khi có queue |

Xóa ở T11. Không thêm vào OpenAPI public; nếu thêm phải có security rõ.

## Ma trận phân quyền

| Endpoint | Public | adm | buyer | pay | view | staff gate | staff admin |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/queue/join`, `/queue/status` | ✅ | | | | | | |
| `/auth/otp`, `/auth/verify` | | ✅ | | | | | |
| `/events` | ✅ | | | | | | |
| `/events/{id}` | ✅ | | | | | | |
| `/admin/events` | ✅ | | | | | | |
| `/admin/events/{id}` | ✅ | | | | | | |
| `/customer/otp` | ✅ | | | | | | |
| `/customer/verify` | ✅ | | | | | | |
| `/customer/orders` | ✅ | | | | | | |
| `/orders/{id}/resend` | ✅ | | | | | | |
| `/zones/{id}/seats` | | ✅ | | | | | |
| `POST /orders` | | ✅ | ✅ | | | | |
| `GET/cancel/pay /orders/{id}` | | | ✅ | | | | |
| `/orders/{id}/tickets` | | | ✅ | | ✅ | | |
| `/mock-gateway/complete` | pay token trong body | | | ✅ | | | |
| `/payments/webhook` | HMAC | | | | | | |
| `/staff/login` | ✅ | | | | | | |
| `/checkin` | | | | | | ✅ | ✅ |
| `/admin/stats` | | | | | | | ✅ |

## Quản trị OpenAPI

- `openapi.yaml` là protected file; sửa phải được duyệt.
- FE sinh type: `pnpm openapi-typescript ../api-spec/openapi.yaml -o src/lib/api/schema.d.ts`.
- CI kiểm tra OpenAPI hợp lệ và type sinh lại không lỗi.
- Khi thêm endpoint: cập nhật OpenAPI + `04-api-contracts.md` + route index + test contract.

### Điểm lệch đã biết

| # | Nguồn A | Nguồn B | Cách xử lý |
|---|---|---|---|
| 1 | Bài viết: `GET /tickets/{id}` | OpenAPI: `GET /orders/{id}/tickets` | Dùng OpenAPI |
| 2 | `04-api.md` chỉ liệt kê một phần endpoint | OpenAPI đầy đủ hơn | OpenAPI là chuẩn |
| 3 | OpenAPI chỉ có `default` error | `04-api.md` có bảng mã lỗi | Bổ sung response 400/401/403/409/422/429/503 khi làm T15 |
| 4 | OpenAPI không mô tả role `admin` cho stats | `04-api.md` nói role admin | Ghi rõ trong description + test |
| 5 | `SeatMap.seats` là tuple | TypeScript sinh ra khó đọc | Giữ contract; viết type guard ở FE |
| 6 | `04-api.md` không có `/dev/admission` | Cần cho T05–T10 | Endpoint tạm, xóa T11 |

## Versioning

POC dùng `/api/v1` cố định. Không có versioning động. Thay đổi phá vỡ contract phải tạo path mới hoặc chấp nhận breaking trong POC sau khi cập nhật FE cùng PR.
