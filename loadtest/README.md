# Load test (k6)

Chạy từ máy khác, không tranh CPU với server.

```bash
export BASE_URL=https://your-demo-host
export EVENT_ID=00000000-0000-7000-8000-000000000001
k6 run hot_seat.js
k6 run queue.js
k6 run onsale.js
k6 run checkin.js
```

Điều kiện:
- `LOADTEST_MODE=true`, SMTP trỏ Mailpit.
- `QUEUE_ADMIT_PER_SECOND=100`.
- Mỗi VU dùng email riêng (script tự sinh).
- `409` không tính lỗi.
- Sau mỗi scenario chạy `scripts/db-check.sh`.

`REPORT.md` là báo cáo kết quả; hiện chưa chạy trên máy 8 vCPU/16 GB.
