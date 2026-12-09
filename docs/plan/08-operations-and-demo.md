# 08. Vận hành và demo

## Mục tiêu

Hệ thống quan sát được, có runbook, backup/restore, và kịch bản demo 10 phút không phụ thuộc may mắn.

## Task tổng quan

| ID | Việc | Phụ thuộc | Gate |
|---|---|---|---|
| OPS-01 | Metrics + dashboard | T16 | P4 |
| OPS-02 | Alert | OPS-01 | P4 |
| OPS-03 | Runbook | OPS-01 | P4 |
| OPS-04 | Backup/restore | INF-10 | P5 |
| OPS-05 | Demo script + dry run | T18 | P5 |
| OPS-06 | Handover/README vận hành | T18 | P5 |

---

## OPS-01 — Metrics

**Việc làm**
- Instrument:
  - HTTP counter/histogram theo route/status.
  - DB pool gauge.
  - Queue waiting/active/admitted.
  - Orders theo trạng thái.
  - Outbox pending/oldest.
  - Needs refund.
  - Checkin theo result.
- `/metrics` Prometheus; bind nội bộ; không qua Caddy.
- Test scrape.

**Đạt:** dashboard thấy số liệu thật khi mua thử.

## OPS-02 — Alert

| Alert | Ngưỡng | Mức |
|---|---|---|
| 5xx | >1% 5 phút | critical |
| Queue đứng | admit 0 trong 2 phút | critical |
| Outbox oldest | >5 phút | warning |
| Needs refund | >0 | warning |
| DB pool | available 0 trong 1 phút | critical |
| Redis/PG down | readyz 503 | critical |
| Checkin p95 | >500ms 5 phút | warning |

- Nếu không có Prometheus, dùng script cron gọi `/metrics`/`/readyz` và gửi cảnh báo (email/webhook).
- Không alert quá nhiều; POC 5–7 alert.

## OPS-03 — Runbook

Đã có ở `docs/system/11-operations.md`. Bổ sung:
- Link dashboard.
- Ai gọi khi sự cố.
- Lệnh restart cụ thể.
- Cách chạy I1–I5.
- Cách dừng bán (`QUEUE_ADMIT_PER_SECOND=0`).
- Cách rotate secret.

**Đạt:** người không làm dự án đọc runbook xử lý được sự cố cơ bản.

## OPS-04 — Backup/restore

- Cron hằng ngày; giữ 7.
- Restore thử trước demo; ghi thời gian.
- Kiểm tra `count(inventory)=50000`, I1–I5.
- Không backup Redis (không cần).
- Lưu backup ngoài máy nếu có thể.

**Đạt:** restore thành công; demo có thể khôi phục.

## OPS-05 — Demo

### Chuẩn bị
- `APP_ENV=demo`, `LOADTEST_MODE=false`.
- Secret mạnh; SMTP thật.
- Seed sạch; 50k.
- Queue admit phù hợp demo (ví dụ 10/s).
- Tạo sẵn 1 đơn paid + vé để demo QR.
- Staff login.
- Điện thoại đã test camera HTTPS.
- Backup.

### Kịch bản 10 phút
1. Trang sự kiện: 50k vé, 6 khu, giá.
2. Queue: 2 tab, vị trí; admit.
3. OTP: email thật/Mailpit.
4. Chọn ghế: canvas; chọn 2; thử ghế vừa mất.
5. Checkout: countdown; hủy; giữ lại.
6. Mock gateway: success; duplicate; delayed.
7. Vé: email link; QR; trước reveal.
8. Soát: xanh; đỏ lần 2.
9. Stats: cập nhật.
10. Invariants: I1–I5 sạch.

### Phương án dự phòng
- Mạng lỗi: dùng vé đã tạo sẵn.
- Email lỗi: mở link vé trực tiếp.
- Camera lỗi: nhập mã tay.
- Queue lỗi: dùng token/đơn đã chuẩn bị.
- DB lỗi: dừng demo, báo; không tự sửa dữ liệu.

### Dry run
- Chạy 2 lần trước demo; ghi lỗi.
- Đo thời gian từng bước.

## OPS-06 — Handover

- README vận hành: URL, tài khoản, secret ở đâu (không ghi giá trị), lệnh.
- Danh sách tính năng/không có.
- Load report.
- Runbook.
- Người trực.
- Kế hoạch sau POC.

**Đạt:** BTC nhận bàn giao, tự chạy demo được.

---

## T18 — Hoàn thiện

**Phụ thuộc:** T17. **Owner:** BE + FE + QA. **Ước lượng:** 1 tuần.

### T18.1 Rà checklist bảo mật
- `docs/system/09-security.md` đủ dấu.
- Test ST-01..15.
- Header/port/secret.

### T18.2 Backup/restore
- Chạy thật; ghi thời gian.

### T18.3 README vận hành
- Local, demo, lệnh, sự cố.
- Không ghi secret.

### T18.4 Kịch bản demo
- 10 phút; dry run 2 lần.

### T18.5 Rà soát kỹ thuật
- Xóa code chết, route dev, log debug.
- Kiểm tra TODO/FIXME.
- `cargo audit`, `pnpm audit`.
- Cập nhật Next.js bản vá.
- Kiểm tra `ticketing-poc-docs/` không bị sửa.

### T18.6 Báo cáo
- Tóm tắt kết quả NFR, test, invariants.
- Ghi rõ giới hạn POC.
- Đề xuất sau POC.

## Gate P5

- [ ] Checklist bảo mật đủ.
- [ ] Backup/restore thử.
- [ ] Demo dry run 2 lần.
- [ ] README vận hành.
- [ ] Load report.
- [ ] Không còn route dev/debug.
- [ ] I1–I5 sạch trên DB demo.
- [ ] BTC xác nhận.

## Lịch demo

| Thời điểm | Việc |
|---|---|
| T-7 ngày | Đóng băng tính năng; bắt đầu rà soát |
| T-5 | Load test cuối; sửa lỗi nghiêm trọng |
| T-3 | Backup/restore; dry run 1 |
| T-2 | Dry run 2; sửa UI |
| T-1 | Đóng băng; kiểm tra secret/port/domain |
| T | Demo |

## Không làm trong P5

- Thêm tính năng mới.
- Đổi schema.
- Nâng cấp lớn dependency (trừ bảo mật).
- Refactor rộng.
- Deploy tự động.
