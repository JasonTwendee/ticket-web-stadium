# 11. Vận hành

## SLO / NFR

| Mã | Chỉ số | Ngưỡng | Đo bằng |
|---|---|---|---|
| NFR-01 | Queue concurrent | 10.000 VU | k6 `queue.js` |
| NFR-02 | `POST /orders` | 100 req/s, p95 < 500 ms | k6 `onsale.js` |
| NFR-03 | 5xx khi load | < 0,5% | k6 + metrics |
| NFR-04 | Nhả ghế quá hạn | < 30 s | IT-06 + metric thời gian |
| NFR-05 | `POST /checkin` | p95 < 500 ms | k6 `checkin.js` |
| NFR-06 | Restart | Không bán trùng | chaos + I1–I5 |
| NFR-07 | Mobile | 360 px, Chrome/Safari | manual/Playwright |

## Metrics

| Metric | Kiểu | Nhãn | Ý nghĩa |
|---|---|---|---|
| `http_requests_total` | counter | route, method, status | lưu lượng/lỗi |
| `http_request_duration_seconds` | histogram | route | p50/p95/p99 |
| `db_pool_connections` | gauge | state | pool đang dùng/idle |
| `db_query_duration_seconds` | histogram | query | truy vấn chậm |
| `queue_waiting` | gauge | event | người chờ |
| `queue_active` | gauge | event | người được mua |
| `queue_admitted_total` | counter | event | tốc độ admit |
| `orders_total` | counter | status | đơn theo trạng thái |
| `outbox_pending` | gauge | — | email tồn |
| `outbox_oldest_age_seconds` | gauge | — | tuổi email cũ nhất |
| `needs_refund_total` | gauge | — | đơn cần hoàn |
| `checkin_total` | counter | result | kết quả quét |
| `seat_hold_conflicts_total` | counter | reason | 409 |

## Dashboard tối thiểu

1. **Tổng quan:** RPS, p95, 5xx, CPU, RAM, DB connections.
2. **Bán vé:** queue waiting/active, orders pending/paid/expired, tốc độ bán, tồn kho.
3. **Thanh toán:** webhook success/fail/duplicate, needs_refund, payment latency.
4. **Email:** outbox pending, oldest age, lỗi SMTP.
5. **Soát vé:** checkin/s, accepted/already_used/invalid, p95.

## Alert

| Alert | Điều kiện | Mức | Hành động |
|---|---|---|---|
| Queue đứng | `queue_waiting` tăng, `queue_admitted_total` = 0 trong 2 phút | critical | restart worker; xem Lua/log |
| 5xx cao | > 1% trong 5 phút | critical | xem DB pool/CPU; giảm admit |
| Outbox tồn | oldest > 5 phút hoặc pending > 100 | warning | kiểm tra SMTP |
| Needs refund | > 0 | warning | xử lý thủ công |
| DB pool cạn | available = 0 trong 1 phút | critical | giảm tải/ tăng pool |
| Redis down | `/readyz` 503 | critical | restart; kiểm tra AOF |
| Check-in chậm | p95 > 500 ms trong 5 phút | warning | index/pool |
| Invariant nghi ngờ | job kiểm tra I1–I5 trả > 0 | critical | dừng bán, điều tra |

## Runbook

### 1. Hàng chờ không nhúc nhích

**Dấu hiệu:** người dùng đứng vị trí; `queue_active` không tăng.

1. `docker compose logs worker --tail=200`.
2. `redis-cli ZCARD q:{eid}:active`, `ZCARD q:{eid}:waiting`.
3. Kiểm tra `QUEUE_ADMIT_PER_SECOND` > 0, `QUEUE_MAX_ACTIVE`.
4. Restart worker: `docker compose restart worker`.
5. Nếu Lua lỗi: kiểm tra phiên bản Redis, script load; có thể `SCRIPT FLUSH` rồi restart worker.
6. Xác nhận có người được admit; theo dõi 2 phút.

### 2. Nhiều 503

1. Xem `/readyz`, log server.
2. Kiểm tra `db_pool_connections`, CPU, `pg_stat_activity`.
3. Giảm `QUEUE_ADMIT_PER_SECOND` tạm thời.
4. Nếu DB quá tải: tăng `shared_buffers`/pool hợp lý; không tăng pool vô hạn.
5. Nếu Redis lỗi: restart; kiểm tra AOF.

### 3. Không nhận email

1. `SELECT id, kind, attempts, last_error, next_attempt_at FROM outbox WHERE sent_at IS NULL ORDER BY id DESC LIMIT 20;`
2. Kiểm tra SMTP host/port/user/password, hạn mức ngày.
3. Gửi thử từ worker/server.
4. Nếu provider chặn: đổi cấu hình; reset `next_attempt_at` cho bản ghi bị kẹt (có kiểm soát).
5. Thông báo người mua xem vé trực tiếp trên web.

### 4. Nghi bán trùng

1. **Dừng bán:** `QUEUE_ADMIT_PER_SECOND=0`, restart worker (hoặc scale 0).
2. Chạy I1–I5.
3. Kiểm tra `tickets` theo `inventory_id`, `orders` paid, payment.
4. Xác định phạm vi; không xóa dữ liệu.
5. Khôi phục từ backup nếu cần; thông báo BTC.
6. Chỉ mở lại sau khi xác nhận invariant sạch.

### 5. Redis down

1. `docker compose restart redis`.
2. Kiểm tra AOF: `redis-check-aof`.
3. Nếu mất dữ liệu: queue/OTP mất; người dùng join lại. Người đã có token vẫn mua được.
4. Rate limit tạm bỏ qua; log cảnh báo; theo dõi abuse.
5. Không chuyển nguồn ghế sang Redis.

### 6. PostgreSQL down

1. Kiểm tra dung lượng đĩa, RAM, log.
2. Restart; nếu hỏng, restore backup gần nhất.
3. Chạy migration (nếu cần) và I1–I5.
4. Thông báo downtime; không nhận đơn mới đến khi `/readyz` 200.

### 7. Worker chết

1. `docker compose ps`; restart.
2. Job chạy lại an toàn; kiểm tra outbox/expiry không trùng.
3. Chạy I1–I5 sau 5 phút.

### 8. Check-in chậm

1. Kiểm tra `pg_stat_activity`, lock trên `tickets`.
2. Kiểm tra index `tickets_one_live_per_seat`.
3. Kiểm tra pool; tăng nếu DB cho phép.
4. Giảm tải quét (nếu có nhiều thiết bị).

## Backup và restore

### Backup

```bash
mkdir -p /backup
docker compose exec -T postgres pg_dump -U ticketing -d ticketing -Fc \
  > /backup/ticketing-$(date +%F-%H%M).dump
find /backup -name 'ticketing-*.dump' -mtime +7 -delete
```

Cron hằng ngày; kiểm tra file > 0; copy ra ngoài máy nếu có thể.

### Restore

```bash
docker compose stop server worker
docker compose exec -T postgres dropdb -U ticketing ticketing
docker compose exec -T postgres createdb -U ticketing ticketing
docker compose exec -T postgres pg_restore -U ticketing -d ticketing < /backup/....dump
docker compose start server worker
```

Thử restore trước demo; ghi thời gian restore.

## Demo checklist

- [ ] `APP_ENV=demo`, `LOADTEST_MODE=false`.
- [ ] Secret mạnh; SMTP thật; domain xác thực.
- [ ] Seed lại sạch; `count(inventory)=50000`.
- [ ] Queue admit cấu hình hợp lý (demo nhỏ).
- [ ] Tạo trước 1 đơn mẫu để demo vé/QR.
- [ ] Staff `admin`/`gate` đăng nhập được.
- [ ] Điện thoại quét QR thật (HTTPS).
- [ ] Màn hình doanh số tự refresh.
- [ ] Backup + restore đã thử.
- [ ] Kịch bản demo 10 phút; phương án khi mạng lỗi.
- [ ] Ghi rõ giới hạn POC trong báo cáo.

## Kịch bản demo gợi ý

1. Trang sự kiện: giới thiệu 50.000 vé, khu, giá.
2. Queue: mở 2 trình duyệt, cho thấy vị trí; tăng admit.
3. OTP: nhận email trong Mailpit/SMTP.
4. Chọn ghế: canvas, chọn 2 ghế; thử ghế vừa bị lấy (mở tab khác).
5. Giữ chỗ: countdown 10 phút; thử hủy.
6. Thanh toán: 4 outcome; cho thấy webhook idempotent (duplicate).
7. Vé: email có QR inline; trước reveal gửi link + thời điểm mở QR (nếu đặt lại `qr_reveal_at`).
8. Soát vé: quét lần 1 xanh, lần 2 đỏ.
9. Doanh số: cập nhật 5 s.
10. Kết luận: invariants sạch; giới hạn POC.

## Bàn giao

- Tài liệu: README vận hành, runbook này, `loadtest/REPORT.md`.
- Quyền: repo, server, domain, SMTP, monitoring.
- Secret: bàn giao qua kênh an toàn, không chat/email plaintext.
- Người trực: ai, kênh liên lạc, thời gian.
- Biết trước: các tính năng không có trong POC (hoàn tiền tự động, offline, v.v.).
