# POC nền tảng bán vé online — Rust + Next.js

Repo POC bán vé cho **sân Mỹ Đình**: một tenant, nhiều sự kiện, sự kiện flagship **50.000 vé**. Mục tiêu: chứng minh bán được dưới tải cao mà **không bán trùng ghế**.

> **Trạng thái 2026-12-08:** đã triển khai mã nguồn end-to-end (BE Rust, FE Next.js, PostgreSQL, Redis, worker, Docker/Caddy). Đã chạy local + Docker stack + E2E. Bản demo đang chạy tại `https://xauusd-bot.tailec308e.ts.net:8443` (Mailpit xem vé tại `:10000` (Basic Auth, credentials trong server `.env`)). **Chưa chạy k6 trên máy 8 vCPU/16 GB**, chưa chạy CI trên GitHub, chưa demo/backup thật. Xem [tracker](docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md).

## Giao diện

UI theo [`DESIGN.md`](DESIGN.md) (Apple-style), mô hình site bán vé nhiều sự kiện: nền trắng/ivory xen kẽ tile navy, nhấn sapphire `#1E3A5F` + champagne `#D4AF37` (override **Midnight Sapphire + Champagne** từ DESIGN.md), accent theo khu, typography Inter/Inter Tight thay SF Pro, body 17px, pill CTA, card 18px hairline, không shadow trên card — shadow chỉ dành cho “artifact” vé; gradient chỉ dùng làm overlay ảnh hero. Đỏ `#B3261E` chỉ dùng cho error/destructive. Font self-host qua `@fontsource-variable`. Trang chủ có tìm kiếm/lọc sự kiện; trang sự kiện có lineup, thư viện ảnh, FAQ, lịch mở cổng/thời lượng, hạng vé + sơ đồ 3D; khách xem lại vé tại `/my-tickets`; thanh toán demo bằng QR quét từ điện thoại; email gửi QR sớm theo `EMAIL_QR_EARLY`; có trang chống đầu cơ `/anti-speculation`; nhân viên tạo/sửa/đăng bán sự kiện tại `/staff/events` và `/staff/events/[id]`. Hero carousel gồm ảnh thật Mỹ Đình và concept concert từ Wikimedia Commons; credit ở footer và [`CREDITS.md`](CREDITS.md).

## Đọc gì trước

| Muốn hiểu | Đọc |
|---|---|
| Tổng quan hệ thống | [`docs/system/00-overview.md`](docs/system/00-overview.md) |
| Kiến trúc | [`docs/system/01-architecture.md`](docs/system/01-architecture.md) |
| Nghiệp vụ, bất biến | [`docs/system/02-domain-model.md`](docs/system/02-domain-model.md) |
| Schema, seed | [`docs/system/03-data-model.md`](docs/system/03-data-model.md) |
| API, token, lỗi | [`docs/system/04-api-contracts.md`](docs/system/04-api-contracts.md) |
| Backend Rust | [`docs/system/05-backend-rust.md`](docs/system/05-backend-rust.md) |
| Frontend Next.js | [`docs/system/06-frontend-nextjs.md`](docs/system/06-frontend-nextjs.md) |
| Luồng chạy | [`docs/system/07-runtime-flows.md`](docs/system/07-runtime-flows.md) |
| Hạ tầng, vận hành | [`docs/system/08-infrastructure.md`](docs/system/08-infrastructure.md), [`11-operations.md`](docs/system/11-operations.md) |
| Deploy xauusd-bot | [`docs/system/14-deployment.md`](docs/system/14-deployment.md) |
| Kiểm kê nguồn | [`docs/system/13-source-inventory.md`](docs/system/13-source-inventory.md) |
| Kế hoạch | [`docs/plan/00-master-plan.md`](docs/plan/00-master-plan.md) |
| Tracker | [`docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md`](docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md) |
| Quy tắc agent | [`AGENTS.md`](AGENTS.md), [`docs/ai/stack-profile.md`](docs/ai/stack-profile.md) |

Đặc tả gốc (read-only): [`ticketing-poc-docs/`](ticketing-poc-docs/README.md). Bài viết: [`POC nền tảng bán vé online thiết kế và kế hoạch triển khai.md`](<POC nền tảng bán vé online thiết kế và kế hoạch triển khai.md>).

## Cấu trúc

```text
api/                  Cargo workspace: domain, server, worker
web/                  Next.js 16 App Router
db/migrations/        0001_init.sql, 0002_multi_tenant_events.sql
api-spec/openapi.yaml Hợp đồng API
infra/                docker-compose, Caddyfile, .env.example
loadtest/             k6 scenarios + REPORT.md
docs/system/          Tài liệu hệ thống
docs/plan/            Kế hoạch triển khai
docs/ai/              Profile, rules, indexes
docs/codexminimal/    Phase plan, tracker, runtime state
ticketing-poc-docs/   Đặc tả đầu vào (read-only)
```

## Chạy local (host API/worker + Docker hạ tầng)

```bash
cp infra/.env.example infra/.env
# sửa secret; QR_SIGNING_KEY:
#   openssl rand -base64 32
docker run -d --name ticketing-pg \
  -e POSTGRES_USER=ticketing -e POSTGRES_PASSWORD=ticketing_dev_password \
  -e POSTGRES_DB=ticketing -p 127.0.0.1:5435:5432 postgres:17-alpine
docker run -d --name ticketing-redis -p 127.0.0.1:6381:6379 redis:7-alpine \
  redis-server --appendonly yes --appendfsync everysec
docker run -d --name ticketing-mailpit \
  -p 127.0.0.1:8025:8025 -p 127.0.0.1:1025:1025 axllent/mailpit

cd api
cargo run -p server -- migrate
cargo run -p server -- seed
cargo run -p server -- serve          # terminal 1
cargo run -p worker                    # terminal 2

cd web
cp .env.example .env.local
pnpm install
pnpm dev                               # http://localhost:3002
```

Mailpit: <http://127.0.0.1:8025>. OTP dev/load: `LOADTEST_MODE=true` → mã `000000`.

## Chạy bằng Docker Compose

```bash
cp infra/.env.example infra/.env
# sửa secret; compose tự override DB/Redis/SMTP host
make up
make migrate
make seed
# https://localhost (Caddy internal CA)
```

Nếu port 80/443 đang bận, dùng override `infra/docker-compose.verify.yml` (8088/8443) như đã dùng để verify.

Khi deploy demo: đặt `APP_ENV=demo`, `DEV_ROUTES_ENABLED=false`, secret mạnh và `SEED_*` khác mặc định; seed sẽ từ chối mật khẩu mặc định ngoài `dev`.

## Lệnh chuẩn

```bash
make up        # docker compose up --build
make migrate   # server migrate
make seed      # 3 sự kiện (flagship 50.000 vé) + staff
make test      # cargo test + pnpm test
make lint      # fmt, clippy -D warnings, eslint, tsc --noEmit
make e2e       # Playwright local (API/worker/web host)
# Docker: E2E_BASE_URL=https://localhost E2E_API_URL=https://localhost/api/v1 make e2e
make db-check  # I1–I5 + D1–D7
make load S=onsale
```

## Đã verify

- `cargo test`: 12 unit + 12 integration (tranh ghế, quota, idempotency, webhook duplicate, amount mismatch paid/pending, reclaim, check-in, expiry, rate limit, queue ghost, OTP atomic).
- `pnpm test`: 5 unit; `pnpm lint`, `pnpm tsc`, `pnpm build`.
- Playwright E2E: queue → OTP → chọn ghế → giữ chỗ → thanh toán → vé QR → check-in 2 lần → stats.
- Multi-event: chọn sự kiện → queue/OTP/seat theo đúng event; admin tạo sự kiện, đăng bán/tạm ẩn; worker admit queue cho mọi sự kiện đang mở bán.
- Docker build `api` và `web`; full compose stack qua Caddy `:8443`, API `/api/v1`, header CSP/HSTS.
- `scripts/db-check.sh`: I1–I5 và D1/D4/D5 sạch.
- `pnpm audit --audit-level high`: không còn high/critical (3 moderate dev).
- Agent review: REQUEST CHANGES → đã sửa H1–H5, M1–M7, M10; còn human review T07/T09.
- Email vé: QR PNG inline cho từng vé khi đã qua `qr_reveal_at`; trước đó gửi link + thời điểm mở QR. Link view token vẫn dùng được.

## Chưa verify

- k6 trên máy 8 vCPU/16 GB (chưa cài k6, chưa có máy).
- CI GitHub Actions (file đã tạo, chưa chạy remote); `cargo audit` chưa chạy.
- Backup/restore thật; demo BTC; human review T07/T09.
- Rate limit chưa test đủ mọi dòng.

## Nguyên tắc bất biến

1. Ghế, đơn, vé, hạn mức chỉ đổi trong **một transaction** PostgreSQL.
2. PostgreSQL là nguồn sự thật của ghế; Redis chỉ hàng chờ/cache/rate limit.
3. Giữ chỗ `FOR UPDATE SKIP LOCKED`, thứ tự id tăng dần.
4. Webhook idempotent theo `provider_txn_id`; QR Ed25519; check-in atomic `valid → used`.
5. Sau test tranh chấp/load chạy I1–I5.

## Dữ liệu

POC dùng dữ liệu giả. Không dùng email/số điện thoại khách hàng thật. Không tích hợp cổng thanh toán thật. Xem [`docs/system/09-security.md`](docs/system/09-security.md).
