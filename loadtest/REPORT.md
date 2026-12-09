# Load test report

- Ngày: 2026-12-08
- Trạng thái: **chưa chạy** — k6 chưa được cài trong môi trường phát triển hiện tại.
- Commit: chưa commit (repo local).
- Máy: chưa có máy 8 vCPU / 16 GB theo kế hoạch.

## Kết quả

Chưa có số đo. Không được dùng tài liệu này để kết luận đạt NFR.

## Cách chạy

```bash
make up
make migrate
make seed
# bật LOADTEST_MODE=true, SMTP_HOST=mailpit, QUEUE_ADMIT_PER_SECOND=100
make load S=hot_seat
make load S=queue
make load S=onsale
make load S=checkin
scripts/db-check.sh
```

## Kỳ vọng

| Scenario | Ngưỡng |
|---|---|
| hot_seat | đúng 1 lần 201, không 5xx |
| queue | lỗi <0,5%, p95 <300ms |
| onsale | p95 POST /orders <500ms, 5xx <0,5%, I1–I5 sạch |
| checkin | p95 <500ms |
