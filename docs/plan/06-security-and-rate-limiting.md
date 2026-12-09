# 06. Bảo mật và rate limit

## Mục tiêu

Đạt checklist `docs/system/09-security.md` với chi phí tối thiểu cho POC; không làm chậm luồng mua vé.

## Task tổng quan

| ID | Việc | Phụ thuộc | Gate |
|---|---|---|---|
| SEC-01 | Config/secret validation | T03.1 | P0 |
| SEC-02 | JWT + ownership | T03.4 | P0–P1 |
| SEC-03 | Header + CSP | INF-05 | P0 |
| SEC-04 | OTP security | T05 | P1 |
| SEC-05 | Webhook HMAC | T09 | P2 |
| SEC-06 | QR Ed25519 | T10 | P2 |
| SEC-07 | Rate limit | T11/T12 | P3 |
| SEC-08 | Dangerous switches | T03/T05 | P0–P3 |
| SEC-09 | PII/logging | T03.6 | P0 |
| SEC-10 | Audit/dependencies | T01 | P0/P5 |

---

## SEC-01 — Secret và config

**Việc làm**
- `Config::load()` validate:
  - secret không rỗng, không `change-me`, ≥32 ký tự khi `APP_ENV != dev`.
  - `QR_SIGNING_KEY` base64 32 byte.
  - `LOADTEST_MODE` guard.
  - `PAYMENT_PROVIDER=mock`.
- Log cấu hình đã che.
- Test: từng trường hợp yếu.

**Đạt:** server không khởi động với secret yếu; test xanh.

**Lưu ý:** dev được phép `change-me` để onboarding; demo/load phải mạnh.

## SEC-02 — JWT và ownership

**Việc làm**
- Claims `typ` bắt buộc; verify chữ ký/hạn.
- Extractor tách loại token.
- Đơn sai email → 404.
- View token đúng order.
- Pay token đúng order + hạn.
- Staff role.
- Test: cross-token (buyer dùng cho staff, view dùng cho order khác).

**Đạt:** ma trận phân quyền `04-api-contracts.md` pass.

## SEC-03 — Header và CSP

**Việc làm**
- Caddy header: HSTS, nosniff, referrer, CSP, frame-ancestors.
- Kiểm tra Next 16 với CSP; nếu cần `unsafe-inline` cho bootstrap, ghi lý do.
- `Permissions-Policy`: camera. Lưu ý: nếu đặt `camera=()` toàn site, `/staff/scan` không chạy. Chọn:
  - bỏ header camera, hoặc
  - `camera=(self)` (cho phép same-origin).
- Test `curl -I`.

**Đạt:** header đủ; scan camera vẫn chạy.

## SEC-04 — OTP security

**Việc làm**
- CSPRNG 6 số.
- HMAC lưu Redis; TTL 300; resend 60.
- Constant-time compare.
- Sai 5 lần xóa.
- Rate limit email/IP.
- Không log.
- `LOADTEST_MODE` guard.

**Đạt:** IT-14; không brute force; không log.

## SEC-05 — Webhook HMAC

**Việc làm**
- Raw body; `timestamp + "." + body`.
- HMAC-SHA256 hex; constant-time.
- 5 phút skew.
- Dedupe `provider_txn_id`.
- Không log raw payload.
- Test IT-11.

**Đạt:** giả webhook 401; replay 200 idempotent.

## SEC-06 — QR Ed25519

**Việc làm**
- Key 32 byte base64; key id `T1`.
- Sign/verify; event check.
- Atomic used.
- Không log payload.
- Test IT-12/13.

**Đạt:** QR giả bị từ chối; quét lại bị từ chối.

## SEC-07 — Rate limit

### Bảng

| Endpoint | Giới hạn | Key | Ghi chú |
|---|---|---|---|
| `POST /queue/join` | 10/phút/IP | `rl:qjoin:{ip}:{window}` | IP từ Caddy |
| `GET /queue/status` | 30/phút/sid | `rl:qstatus:{sid}:{window}` | |
| `POST /auth/otp` | 1/60 s/email | `rl:otp:{email}:{60}` | |
| `POST /auth/otp` | 5/giờ/email | `rl:otp:{email}:{3600}` | |
| `POST /auth/otp` | 20/giờ/IP | `rl:otp:{ip}:{3600}` | |
| `POST /auth/verify` | 5 sai/mã | OTP attempts | Không phải fixed window |
| `POST /orders` | 10/phút/email | `rl:orders:{email}:{60}` | |
| `POST /staff/login` | 5/phút/IP | `rl:login:{ip}:{60}` | |

### Việc làm
- Lua `INCR` + `EXPIRE` atomic.
- Trả 429 + `Retry-After` (giây).
- `LOADTEST_MODE` tắt giới hạn IP; giữ email nếu có.
- IP tin cậy: `X-Real-IP` từ Caddy; local fallback `ConnectInfo`.
- Test từng dòng; test header giả.

**Đạt:** đúng bảng; không bypass; load test không bị 429 IP.

## SEC-08 — Công tắc nguy hiểm

| Biến | Guard |
|---|---|
| `LOADTEST_MODE=true` | Từ chối nếu `APP_ENV=production` hoặc `SMTP_HOST` không phải mailpit |
| `PAYMENT_PROVIDER=mock` | Chỉ POC; UI banner |
| `QUEUE_ADMIT_PER_SECOND=0` | Cho phép; runbook |
| Seed | Từ chối production |

**Đạt:** test khởi động sai điều kiện bị từ chối.

## SEC-09 — PII và logging

**Việc làm**
- Helper che email (`a***@domain`), phone (`0912***678`).
- Không log OTP/token/QR/password.
- Log request id, route, status, latency.
- Test log mẫu.

**Đạt:** grep log không thấy PII/secret.

## SEC-10 — Audit dependencies

**Việc làm**
- CI `cargo audit`, `pnpm audit`.
- Ngưỡng: high/critical chặn merge; medium ghi nhận.
- Cập nhật Next.js bản vá mới nhất trước demo.
- Không dùng crate bỏ hoang.

**Đạt:** audit sạch mức cao; ghi report.

## Checklist triển khai bảo mật

- [ ] SEC-01..10 xong.
- [ ] Checklist `docs/system/09-security.md` đủ dấu.
- [ ] `curl -I` header đủ.
- [ ] Port nội bộ không public.
- [ ] `LOADTEST_MODE=false` ở demo.
- [ ] Secret mạnh; rotate được.
- [ ] Backup/restore.
- [ ] Log không PII.
- [ ] Rate limit thử 429.
- [ ] QR/webhook giả bị từ chối.

## Test bảo mật tối thiểu

| Mã | Test |
|---|---|
| ST-01 | Thiếu token → 401 |
| ST-02 | Sai typ → 401 |
| ST-03 | Token hết hạn → 401 |
| ST-04 | Buyer A đọc đơn B → 404 |
| ST-05 | View token sai order → 404 |
| ST-06 | Staff gate gọi stats → 403 |
| ST-07 | Webhook sai chữ ký → 401 |
| ST-08 | Webhook quá 5 phút → 401 |
| ST-09 | QR sửa 1 ký tự → invalid_signature |
| ST-10 | OTP sai 5 lần → hủy |
| ST-11 | Rate limit join → 429 |
| ST-12 | Body >64KB → 413 |
| ST-13 | Panic route → 500 generic |
| ST-14 | Log không chứa email thô/token |
| ST-15 | LOADTEST_MODE + production → không khởi động |
