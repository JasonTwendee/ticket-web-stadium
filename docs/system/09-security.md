# 09. Bảo mật

POC chạy công khai trên Internet nên vẫn cần mức bảo vệ tối thiểu. Đây không phải hệ thống bán vé thật; không dùng dữ liệu khách hàng thật.

**Trạng thái 2026-12-08:** đã code Caddy HTTPS/HSTS/CSP, secret validation, Argon2id, HMAC/OTP constant-time, body limit/timeout, rate limit, JWT typ/ownership, QR Ed25519, LOADTEST guard và không log PII. `pnpm audit --audit-level high` sạch high/critical (còn 3 moderate dev); `cargo audit` chưa chạy. Chưa cấu hình domain/cert demo, chưa test backup/restore.

## Tài sản và ranh giới tin cậy

| Tài sản | Nơi lưu | Mức nhạy cảm |
|---|---|---|
| Ghế/đơn/vé/hạn mức | PostgreSQL | Cao (tính đúng) |
| Secret JWT/webhook/OTP/QR | `infra/.env` | Rất cao |
| OTP, token | Redis / client | Cao, ngắn hạn |
| Email, phone | PostgreSQL | PII |
| QR payload | Vé | Cao (quyền vào sân) |
| Mật khẩu staff | PostgreSQL (Argon2id) | Rất cao |
| Log | Docker/host | Trung bình, phải che PII |

Ranh giới:
- Internet → Caddy: untrusted.
- Caddy → server/web: tin cậy một phần; `X-Real-IP` do Caddy đặt.
- server/worker → PostgreSQL/Redis: mạng nội bộ Docker.
- server/worker → SMTP: ra ngoài; không gửi secret/PII thừa.

## Threat model (rút gọn)

| Mối đe dọa | Kịch bản | Kiểm soát |
|---|---|---|
| Bán trùng | Hai người giữ cùng ghế | Row lock + transaction + invariant I1 |
| Vượt hạn mức | Một email mua >4 | Upsert quota trong transaction + rate limit |
| Đầu cơ | Bot giữ chỗ hàng loạt | Queue, rate limit, OTP email, hold TTL |
| Giả webhook | Kẻ tấn công POST payment | HMAC + timestamp + constant-time |
| Giả QR | Sửa payload QR | Ed25519 signature + event check |
| Dùng lại QR | Quét hai lần | Atomic `valid → used` |
| Chiếm đơn | Đoán order id | Buyer email khớp; sai chủ 404 |
| Lộ token qua URL/log | Token trong query/log | Token trong header; view/pay trong hash; không log |
| Brute force OTP | Thử 6 số | 5 lần sai/mã + rate limit + TTL 5 phút |
| Brute force login | Thử mật khẩu staff | Argon2id + 5/phút/IP |
| Dump DB | Lộ PG port | Không public; firewall; secret mạnh |
| Lộ secret | Commit `.env` | gitignore; secret env; audit |
| Abuse tải | Spam join/OTP | Rate limit theo IP/email/sid |
| XSS | Nội dung email/tên sự kiện | Render text; CSP; escape |
| CSRF | Cookie | Không dùng cookie; token header |
| Clickjacking | Iframe | `frame-ancestors 'none'` |
| Rò PII qua log | Log email/phone | Che/không log |

## Kiểm soát bắt buộc

### Vận chuyển và mạng
- [ ] HTTPS qua Caddy; HSTS `max-age=31536000`.
- [ ] Chỉ mở 80, 443, 22 (SSH khóa).
- [ ] PostgreSQL, Redis, Mailpit, metrics không public.
- [ ] `X-Real-IP` chỉ lấy từ Caddy; không tin header client.
- [ ] Body limit 64 KB; timeout request 10 s.

### Secret và cấu hình
- [ ] Secret chỉ trong `infra/.env` (gitignore) hoặc secret manager.
- [ ] Server từ chối khởi động nếu secret trống, `change-me`, hoặc < 32 ký tự khi `APP_ENV != dev`.
- [ ] `QR_SIGNING_KEY` base64 đúng 32 byte.
- [ ] Không log giá trị secret; log cấu hình đã che.
- [ ] `.env.example` chỉ placeholder.
- [ ] `cargo audit` + `pnpm audit` trong CI.

### Xác thực và phân quyền
- [ ] JWT HS256; kiểm `typ`, `exp`, chữ ký.
- [ ] Buyer token gắn email; đơn sai chủ trả 404.
- [ ] View token chỉ đọc đúng order.
- [ ] Pay token chỉ dùng mock gateway, hết hạn theo đơn.
- [ ] Staff token 12 h; role `admin`/`gate`; stats chỉ admin.
- [ ] Mật khẩu staff Argon2id; verify trong `spawn_blocking`.
- [ ] Rate limit login 5/phút/IP.

### OTP
- [ ] 6 số CSPRNG; TTL 300 s; resend 60 s.
- [ ] Lưu HMAC, không lưu plaintext.
- [ ] So sánh constant-time.
- [ ] Sai 5 lần hủy mã.
- [ ] Rate limit 1/60 s/email, 5/giờ/email, 20/giờ/IP.
- [ ] `LOADTEST_MODE` chỉ dev/load; OTP `000000`; guard production.

### Webhook
- [ ] HMAC-SHA256 trên `timestamp + "." + raw_body`.
- [ ] Constant-time compare.
- [ ] Lệch > 300 s từ chối.
- [ ] `provider_txn_id` unique; replay 200.
- [ ] Không log raw payload chứa PII.

### QR
- [ ] Ed25519; key id `T1`.
- [ ] Verify trước khi update.
- [ ] Kiểm event.
- [ ] Atomic `valid → used`.
- [ ] Không log payload QR.
- [x] QR được gửi inline trong email cho đúng người mua; email không chứa secret khác. Không log QR.

### Rate limit
- [ ] Đúng bảng `04-api-contracts.md`.
- [ ] Trả 429 + `Retry-After`.
- [ ] IP lấy từ Caddy.
- [ ] `LOADTEST_MODE` tắt giới hạn IP có kiểm soát.

### Header và trình duyệt
- [ ] HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- [ ] CSP hạn chế nguồn script; không `unsafe-eval` production.
- [ ] `frame-ancestors 'none'`.
- [ ] `Permissions-Policy` phù hợp (camera chỉ route scan nếu tách được).
- [ ] Không lưu token nhạy cảm trong URL; hash được xóa.

### Dữ liệu cá nhân
- [ ] Chỉ dữ liệu giả hoặc email nội bộ.
- [ ] Log che email/phone.
- [ ] Không gửi email hàng loạt ngoài luồng mua.
- [ ] Trước bán thật: rà soát đồng ý, lưu trữ, xóa dữ liệu.

## Công tắc nguy hiểm

| Biến | Tác dụng | Điều kiện bảo vệ |
|---|---|---|
| `LOADTEST_MODE=true` | OTP luôn `000000`; tắt rate limit theo IP | Từ chối nếu `APP_ENV=production` hoặc `SMTP_HOST` khác mailpit |
| `PAYMENT_PROVIDER=mock` | Ai cũng "trả tiền" được | Chỉ POC; UI hiện băng "Bản thử nghiệm, không thu tiền thật" |
| `QUEUE_ADMIT_PER_SECOND=0` | Dừng admit | Dùng khi điều tra sự cố, không phải tắt hệ thống |
| `DEV_ROUTES_ENABLED=true` | Mở `/dev/admission` | Chỉ khi `APP_ENV=dev`; compose override `false` |
| `SEED_*` | Tạo tài khoản | Từ chối seed khi `APP_ENV=production` |

Khi bật `LOADTEST_MODE` trên máy có IP công khai: chặn truy cập ngoài trừ IP máy k6 (firewall/security group).

## Checklist trước demo

- [ ] Đổi toàn bộ secret khỏi `change-me`; độ dài ≥ 32.
- [ ] `APP_ENV=demo`; `LOADTEST_MODE=false`.
- [ ] SMTP thật đã xác thực SPF/DKIM; gửi thử.
- [ ] `PAYMENT_PROVIDER=mock` + banner thử nghiệm.
- [ ] TLS hợp lệ; HSTS; CSP; header kiểm tra bằng `curl -I`.
- [ ] PostgreSQL/Redis/Mailpit không public (`docker ps`, `ss -lntp`).
- [ ] SSH key-only; tắt password auth.
- [ ] Rate limit hoạt động; thử 429.
- [ ] Backup chạy; restore thử.
- [ ] `cargo audit`, `pnpm audit` sạch mức cao.
- [ ] Log không chứa OTP/token/QR/email thô.
- [ ] Chạy I1–I5 sau demo thử.

## Ứng phó sự cố

| Sự cố | Hành động ngay | Điều tra |
|---|---|---|
| Nghi bán trùng | `QUEUE_ADMIT_PER_SECOND=0`; dừng bán | Chạy I1–I5; log FULFIL; transaction; restore nếu cần |
| Lộ secret | Rotate JWT/webhook/OTP/QR; restart | Kiểm tra log/commit; vô hiệu token cũ (đổi JWT_SECRET) |
| Webhook giả | Chặn IP; rotate webhook secret | Kiểm tra signature/timestamp; payment lạ |
| Spam OTP | Tăng rate limit/chặn IP; tạm tắt OTP | Redis counter; log |
| QR giả | Rotate QR key (key id mới); thu hồi vé | Checkin invalid; payload |
| DB down | Dừng nhận đơn; restore | Log PG; dung lượng đĩa |
| Redis down | Chờ AOF; client join lại | Log Redis; bộ nhớ |

## Rủi ro còn lại (chấp nhận POC)

- Token trong `sessionStorage` vẫn có thể bị XSS; CSP và không render HTML lạ giảm thiểu.
- Mock payment cho phép ai cũng "trả tiền"; chỉ POC.
- Quét vé cần mạng; mất mạng tại cổng không soát được.
- Không có MFA cho staff.
- Không có WAF/bot protection chuyên dụng.
- Không có mã hóa at-rest ngoài disk encryption của host.
- Email có thể vào spam; xem vé trực tiếp trên web.
- Rate limit theo IP có thể chặn nhầm người dùng sau NAT di động; POC giữ ngưỡng spec, có thể nới theo cấu hình khi demo.

Các rủi ro này phải được ghi rõ trong báo cáo demo; không được hiểu là sẵn sàng bán thật.

## Chống đầu cơ / chợ đen vé

- Giới hạn 4 vé/email/sự kiện, tính cả pending và paid.
- Queue + OTP + rate limit cho OTP/order/resend.
- QR ký Ed25519, mỗi vé chỉ accepted một lần; quét lại trả `already_used` kèm first scan.
- Admin stats có `duplicate_scans`; cảnh báo khi có quét trùng.
- Vé không có API chuyển nhượng/bán lại; chính sách công khai tại `/anti-speculation`.
