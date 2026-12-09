# 08. Hạ tầng và vận hành

File: `infra/docker-compose.yml`, `infra/Caddyfile`, `infra/.env.example`. Dockerfile cho `api/` và `web/` do task T01 tạo.

## Yêu cầu Dockerfile
- `api`: multi-stage, build release, `SQLX_OFFLINE=true`, image chạy tối giản, user không phải root, có hai binary `server` và `worker` trong `PATH`. Build context là gốc repo (để lấy được `db/migrations`), thêm `.dockerignore` loại `web/`, `target/`, `infra/.env`.
- `web`: Next.js `output: "standalone"`, user không phải root, cổng 3000.

## Chạy lần đầu
```
cp infra/.env.example infra/.env   # sửa secret
make up
make migrate
make seed
```
Local: `https://localhost` (chứng chỉ nội bộ của Caddy), Mailpit `http://localhost:8025`.

## Máy chủ demo
8 vCPU, 16 GB RAM, SSD 100 GB, Linux LTS, Docker. Cần tên miền trỏ về máy để Caddy cấp HTTPS; đặt `SITE_ADDRESS`, `PUBLIC_URL`, `APP_ENV=demo`.
Máy nhỏ hơn vẫn chạy được nhưng phải giảm `shared_buffers` và không dùng kết quả để đánh giá NFR.

## Email thật
Dùng gói miễn phí hỗ trợ SMTP (ví dụ Brevo, kiểm tra hạn mức hiện hành khi đăng ký). Xác thực tên miền gửi (SPF, DKIM). Không test tải bằng email thật.

## Sao lưu
Hằng ngày `pg_dump -Fc`, giữ 7 bản. Thử restore một lần trước demo.

## Quan sát
- Log JSON qua `tracing`, mỗi request có `request_id`, thời gian xử lý, mã kết quả.
- Metrics Prometheus tại `/metrics` (chỉ nội bộ): độ trễ theo route, lỗi, pool DB đang dùng, độ dài hàng chờ, đơn theo trạng thái, outbox tồn đọng, đơn `needs_refund`.

## Xử lý nhanh
| Dấu hiệu | Kiểm tra | Làm |
|---|---|---|
| Hàng chờ không nhúc nhích | log worker, `ZCARD q:*:active` | restart worker; xem `QUEUE_MAX_ACTIVE` |
| Nhiều lỗi 503 | pool DB, CPU | giảm `QUEUE_ADMIT_PER_SECOND` |
| Không nhận email | `outbox.last_error` | kiểm tra SMTP, hạn mức ngày |
| Nghi bán trùng | chạy I1-I5 trong `docs/03-database.md` | dừng admit (`QUEUE_ADMIT_PER_SECOND=0`), điều tra |
