# 07. Bảo mật

## Bắt buộc
- [ ] HTTPS qua Caddy; chỉ mở 80, 443, 22 (SSH bằng khóa).
- [ ] PostgreSQL, Redis, Mailpit không public.
- [ ] Secret chỉ nằm trong `infra/.env` (đã gitignore). Server từ chối khởi động nếu secret trống, còn giá trị `change-me`, hoặc ngắn hơn 32 ký tự (khi `APP_ENV` khác `dev`).
- [ ] Mật khẩu staff băm Argon2id.
- [ ] So sánh chữ ký và mã OTP constant-time.
- [ ] Giới hạn body 64 KB, timeout request 10 giây.
- [ ] Rate limit theo `docs/04-api.md`. IP lấy từ header do Caddy đặt, không tin header client gửi.
- [ ] Header: HSTS, X-Content-Type-Options, Referrer-Policy `no-referrer`, CSP hạn chế nguồn script.
- [ ] Token trong URL đặt ở phần `#` để không vào access log.
- [ ] `cargo audit` và `pnpm audit` trong CI.

## Công tắc nguy hiểm
| Biến | Tác dụng | Điều kiện bảo vệ |
|---|---|---|
| `LOADTEST_MODE=true` | OTP luôn là `000000`, tắt rate limit theo IP | Từ chối khởi động nếu `APP_ENV=production` hoặc `SMTP_HOST` khác `mailpit` |
| `PAYMENT_PROVIDER=mock` | Ai cũng "trả tiền" được | Chỉ dùng POC; giao diện hiện băng "Bản thử nghiệm, không thu tiền thật" |

Khi bật `LOADTEST_MODE` trên máy có IP công khai, chặn truy cập ngoài trừ IP máy chạy k6.

## Dữ liệu cá nhân
POC chỉ dùng dữ liệu giả hoặc email của người trong đội. Trước khi bán thật cần rà soát pháp lý về đồng ý, lưu trữ, xóa dữ liệu.
