# 10. Danh sách task cho agent

Làm theo thứ tự. "Xong" = tiêu chí đạt, `make lint test` xanh. Cột T tương ứng tuần trong kế hoạch.

## Giai đoạn 1: nền tảng (T1)
- [ ] **T01 Khung repo.** Phụ thuộc: không. Làm: Cargo workspace, Next.js, Dockerfile, Makefile, CI, `.gitignore`, `/healthz`, `/readyz`. Đạt: `make up` chạy đủ dịch vụ; `https://localhost` mở được; CI chạy lint và test.
- [ ] **T02 Database và seed.** Phụ thuộc: T01. Làm: `server migrate`, `server seed`. Đạt: 50.000 dòng inventory đúng bảng khu; seed chạy lại được.
- [ ] **T03 Nền API.** Phụ thuộc: T01. Làm: cấu hình có kiểm tra, `AppError`, log, request id, JWT, giới hạn body, timeout. Đạt: test mã lỗi và test từ chối khởi động khi secret yếu.
- [ ] **T04 Trang sự kiện.** Phụ thuộc: T02, T03. Làm: `GET /events/{id}`, route `/`, client API sinh từ OpenAPI. Đạt: hiển thị khu, giá, số còn lại.

## Giai đoạn 2: giữ chỗ (T2)
- [ ] **T05 OTP và token người mua.** Phụ thuộc: T03. Đạt: IT-14, rate limit OTP, email vào Mailpit. Tạm cấp token adm bằng endpoint chỉ có khi `APP_ENV=dev` (xóa ở T11).
- [ ] **T06 Sơ đồ ghế.** Phụ thuộc: T04. Làm: `GET /zones/{id}/seats` cache 2 giây, `/seats`, `/seats/[zoneId]`. Đạt: chọn tối đa 4 ghế; khu 10.000 ghế cuộn mượt.
- [ ] **T07 Giữ chỗ.** Phụ thuộc: T05. Làm: `POST/GET /orders`, cancel. Đạt: IT-01 đến IT-05. **Task quan trọng nhất; yêu cầu review của người.**
- [ ] **T08 Nhả chỗ + checkout.** Phụ thuộc: T07. Đạt: IT-06, IT-16 (phần nhả chỗ); đồng hồ đúng khi đổi giờ máy khách.

## Giai đoạn 3: thanh toán và vé (T3)
- [ ] **T09 Webhook + cổng giả lập.** Phụ thuộc: T08. Đạt: IT-07 đến IT-11. **Yêu cầu review của người.**
- [ ] **T10 Vé, QR, email.** Phụ thuộc: T09. Làm: ký QR, outbox, `/tickets/[orderId]`. Đạt: mua trọn luồng, nhận email, mở link thấy QR; trước `qr_reveal_at` không có QR trong response.

## Giai đoạn 4: hàng chờ, soát vé (T4)
- [ ] **T11 Hàng chờ.** Phụ thuộc: T05. Đạt: IT-15; tải lại trang giữ vị trí; không có token adm thì không gọi được OTP, sơ đồ, đơn.
- [ ] **T12 Rate limit.** Phụ thuộc: T11. Đạt: đúng bảng giới hạn; có test.
- [ ] **T13 Soát vé.** Phụ thuộc: T10. Đạt: IT-12, IT-13; quét được bằng điện thoại thật (người thử).
- [ ] **T14 Doanh số.** Phụ thuộc: T09. Đạt: số khớp truy vấn trực tiếp; role `gate` bị từ chối.
- [ ] **T15 E2E.** Phụ thuộc: T10-T14. Đạt: Playwright mua → nhận vé → soát → soát lại bị từ chối.

## Giai đoạn 5: tải (T5)
- [ ] **T16 Kịch bản k6 và metrics.** Phụ thuộc: T15. Đạt: chạy được cả 5 kịch bản.
- [ ] **T17 Đo và tối ưu.** Phụ thuộc: T16. Đạt: `loadtest/REPORT.md` trên máy đúng cấu hình. Cần người cấp máy chủ.

## Giai đoạn 6: demo (T6)
- [ ] **T18 Hoàn thiện.** Phụ thuộc: T17. Làm: rà checklist bảo mật, sao lưu và restore, README vận hành, kịch bản demo. Đạt: checklist `07-security.md` đủ dấu.
