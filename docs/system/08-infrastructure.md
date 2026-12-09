# 08. Hạ tầng và triển khai

## Môi trường

| Môi trường | Mục đích | Đặc điểm |
|---|---|---|
| `dev` | Phát triển local | Docker Compose, Caddy localhost, Mailpit, OTP thật/`LOADTEST_MODE` |
| `load` | k6 | `LOADTEST_MODE=true`, SMTP=Mailpit, queue admit cao, máy riêng chạy k6 |
| `demo` | Demo BTC | `APP_ENV=demo`, SMTP thật, secret thật, HTTPS tên miền |
| `production` | Không dùng cho POC | `LOADTEST_MODE` bị từ chối |

## Topology

```mermaid
flowchart TB
  subgraph Host["Máy chủ demo 8 vCPU / 16 GB / SSD 100 GB"]
    Caddy["caddy :80,:443"]
    Web["web :3000"]
    Server["server :8080"]
    Worker["worker (no port)"]
    PG["postgres :5432"]
    Redis["redis :6379"]
    Mail["mailpit :8025 (127.0.0.1)"]
  end
  Internet --> Caddy
  Caddy -->|/*| Web
  Caddy -->|/api/*| Server
  Web -->|INTERNAL_API_URL| Server
  Server --> PG
  Server --> Redis
  Server -->|OTP| Mail
  Worker --> PG
  Worker --> Redis
  Worker -->|email| Mail
```

Chỉ mở 80/443 và SSH (khóa). PostgreSQL, Redis, Mailpit, `/metrics`, `/healthz`, `/readyz` không public.

## Docker Compose

Nguồn hiện tại: `infra/docker-compose.yml`.

| Service | Image/Build | Port | Phụ thuộc | Ghi chú |
|---|---|---|---|---|
| `caddy` | `caddy:2` | 80, 443 | web, server | TLS, route, header |
| `web` | build `web/Dockerfile` | nội bộ 3000 | — | `INTERNAL_API_URL=http://server:8080` |
| `server` | build `api/Dockerfile` | nội bộ 8080 | postgres, redis healthy | command `server serve` |
| `worker` | cùng image `api` | — | postgres, redis healthy | command `worker` |
| `postgres` | `postgres:17` | nội bộ 5432 | — | `max_connections=200`, `shared_buffers=2GB` |
| `redis` | `redis:7` | nội bộ 6379 | — | AOF `everysec` |
| `mailpit` | `axllent/mailpit` | `127.0.0.1:8025` | — | UI dev |

Volume: `caddy_data`, `pg_data`, `redis_data`.

Đã bổ sung trong implementation:
- Healthcheck `server` (`/healthz`) và `web` (`:3000`).
- `restart: always`, log rotation `10m × 3`.
- `depends_on` health cho postgres/redis.
- `stop_grace_period: 30s` cho server/worker.
- Worker dùng entrypoint `/usr/local/bin/worker`.

## Cổng và phơi bày

| Cổng | Public | Ghi chú |
|---|---|---|
| 80 | ✅ | Caddy redirect HTTPS |
| 443 | ✅ | Caddy TLS |
| 22 | ✅ (khóa) | SSH |
| 3000 | ❌ | web nội bộ |
| 8080 | ❌ | server nội bộ |
| 5432 | ❌ | PostgreSQL |
| 6379 | ❌ | Redis |
| 8025 | ❌ | Mailpit chỉ `127.0.0.1` |
| 9090 | ❌ | metrics nội bộ (nếu tách) |

Firewall host chỉ mở 80/443/22. Docker publish port phải kiểm tra lại (`docker ps`).

## Biến môi trường

Nguồn mẫu: `infra/.env.example`; `infra/.env` gitignore.

| Biến | Mặc định dev | Ghi chú |
|---|---|---|
| `APP_ENV` | `dev` | `dev|demo`; không production |
| `SITE_ADDRESS` | `localhost` | Caddy site |
| `PUBLIC_URL` | `https://localhost` | Link email |
| `EVENT_ID` | `00000000-0000-7000-8000-000000000001` | Phải khớp seed + `NEXT_PUBLIC_EVENT_ID` |
| `POSTGRES_PASSWORD` | `change-me` | Đổi ở demo |
| `DATABASE_URL` | `postgres://ticketing:change-me@postgres:5432/ticketing` | |
| `DB_MAX_CONNECTIONS` | `50` | |
| `REDIS_URL` | `redis://redis:6379` | |
| `JWT_SECRET` | `change-me` | ≥32 ký tự khi không dev |
| `WEBHOOK_SECRET` | `change-me` | |
| `OTP_SECRET` | `change-me` | |
| `QR_SIGNING_KEY` | `change-me` | base64 32 byte |
| `HOLD_TTL_SECONDS` | `600` | |
| `EXPIRY_BATCH_SIZE` | `500` | số đơn nhả mỗi batch; worker lặp đến hết |
| `DEV_ROUTES_ENABLED` | `true` (local) / `false` (compose) | chỉ bật `/dev/admission` khi `APP_ENV=dev` |
| `MAX_TICKETS_PER_EMAIL` | `4` | ≤4 |
| `QUEUE_ADMIT_PER_SECOND` | `50` | Load test 100 |
| `QUEUE_MAX_ACTIVE` | `3000` | |
| `PAYMENT_PROVIDER` | `mock` | POC chỉ mock |
| `LOADTEST_MODE` | `false` | Guard production/mailpit |
| `SMTP_HOST` | `mailpit` | Demo: provider thật |
| `SMTP_PORT` | `1025` | |
| `SMTP_USERNAME`/`SMTP_PASSWORD` | rỗng | |
| `SMTP_TLS` | `false` | |
| `MAIL_FROM` | `Ticketing POC <noreply@example.com>` | Xác thực domain khi demo |
| `ADMIN_EMAIL` | `admin@example.com` | Nhận needs_refund |
| `SEED_ADMIN_PASSWORD` | `change-me` | |
| `SEED_GATE_PASSWORD` | `change-me` | |

Bổ sung đề xuất: `RUST_LOG`, `REQUEST_TIMEOUT_SECONDS=10`, `BODY_LIMIT_BYTES=65536`, `OTP_TTL_SECONDS=300`, `OTP_RESEND_SECONDS=60`, `BUYER_TOKEN_TTL_SECONDS=1800`, `ADMISSION_TOKEN_TTL_SECONDS=900`, `STAFF_TOKEN_TTL_SECONDS=43200`, `VIEW_TOKEN_DAYS=7`, `WEBHOOK_MAX_SKEW_SECONDS=300`, `SEAT_CACHE_SECONDS=2`.

Quy tắc:
- `infra/.env` không commit.
- `infra/.env.example` chỉ chứa placeholder, không secret thật.
- Server từ chối khởi động nếu secret yếu khi `APP_ENV != dev`.
- Không đưa secret vào `NEXT_PUBLIC_*`.

## Dockerfile

### `api/Dockerfile`

- Multi-stage: `cargo build --release` → image runtime tối giản (debian slim hoặc distroless).
- Build context là gốc repo để lấy `db/migrations`.
- `SQLX_OFFLINE=true`; copy `.sqlx`.
- Cài `server` và `worker` vào `PATH`; `ENTRYPOINT` mặc định `server`.
- User không phải root; `WORKDIR /app`.
- `.dockerignore`: `web/`, `target/`, `infra/.env`, `.git/`, `node_modules/`.
- Cache layer: copy `Cargo.toml`/`Cargo.lock` trước, dummy `main` để cache deps, rồi copy source.

### `web/Dockerfile`

- Multi-stage: `pnpm fetch`/`pnpm install --frozen-lockfile` → `pnpm build` → runner standalone.
- `output: "standalone"`; copy `.next/standalone`, `.next/static`, `public`.
- User `nextjs` (UID 1001) không phải root; `PORT=3000`.
- Build arg `NEXT_PUBLIC_EVENT_ID`.
- `.dockerignore`: `node_modules`, `.next`, `e2e`, `.env*`.

## Caddy

Nguồn hiện tại: `infra/Caddyfile`.

```caddyfile
{$SITE_ADDRESS} {
    encode zstd gzip

    header {
        Strict-Transport-Security "max-age=31536000"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "no-referrer"
        Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        Permissions-Policy "camera=(self), microphone=(), geolocation=()"
    }

    handle /api/* {
        reverse_proxy server:8080 {
            header_up X-Real-IP {remote_host}
        }
    }

    handle {
        reverse_proxy web:3000
    }
}
```

Bổ sung T01/SEC:
- CSP: `default-src 'self'; script-src 'self' 'unsafe-inline'` (Next cần inline cho bootstrap; cân nhắc nonce); `img-src 'self' data:; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
- `Permissions-Policy` hạn chế camera/mic (chỉ staff scan cần camera; nếu chặn toàn site, camera không chạy — cấu hình theo path hoặc bỏ).
- Không public `/healthz`, `/readyz`, `/metrics`.
- `header_up X-Real-IP` chỉ dùng `{remote_host}`; không tin header client.
- Log access không chứa query nhạy cảm; token nằm hash nên không vào access log.

## Local dev

```bash
cp infra/.env.example infra/.env   # sửa secret
make up
make migrate
make seed
# https://localhost (Caddy internal CA) — thêm trust cert nếu cần
# Mailpit: http://localhost:8025
```

Chạy riêng không Docker (tùy chọn):
```bash
# hạ tầng
docker compose -f infra/docker-compose.yml up -d postgres redis mailpit
# api
cd api && cargo run -p server -- migrate && cargo run -p server -- seed && cargo run -p server -- serve
# worker
cd api && cargo run -p worker
# web
cd web && pnpm dev
```

Cần `DATABASE_URL`, `REDIS_URL`, `INTERNAL_API_URL` trỏ đúng localhost.

## Máy chủ demo

- 8 vCPU, 16 GB RAM, SSD 100 GB, Linux LTS, Docker.
- Tên miền trỏ về máy; `SITE_ADDRESS`, `PUBLIC_URL`, `APP_ENV=demo`.
- Caddy tự cấp TLS Let's Encrypt.
- Firewall: 80/443/22; SSH key-only; fail2ban (đề xuất).
- `postgres` tuning: `shared_buffers=2GB`, `max_connections=200`; theo dõi RAM.
- Docker log rotation; cron backup; monitoring host.
- Không bật `LOADTEST_MODE` trên IP public; nếu buộc, chặn ngoài trừ IP k6.

## CI/CD

Đề xuất GitHub Actions (chốt ở T01). Pipeline:

```yaml
jobs:
  api:
    services: [postgres:17, redis:7]
    steps:
      - cargo fmt --check
      - cargo clippy --all-targets -- -D warnings
      - cargo test
      - SQLX_OFFLINE=true cargo build --release
      - cargo audit
  web:
    steps:
      - pnpm install --frozen-lockfile
      - pnpm lint
      - pnpm tsc --noEmit
      - pnpm test
      - pnpm build
      - pnpm audit
  contracts:
    steps:
      - openapi lint/validate
      - regenerate types; git diff --exit-code
  docker:
    steps:
      - docker build api
      - docker build web
  e2e:
    needs: [api, web]
    steps:
      - docker compose up -d
      - make migrate seed
      - pnpm e2e
```

- Cache Cargo registry/target và pnpm store.
- `SQLX_OFFLINE=true` + `.sqlx` commit.
- CI không cần secret thật; dùng biến test.
- E2E có thể chạy nightly/manual nếu chậm.
- Không auto-deploy POC; deploy thủ công có checklist.

## Sao lưu

- Hằng ngày: `pg_dump -Fc -f /backup/ticketing-$(date +%F).dump`.
- Giữ 7 bản; kiểm tra dung lượng.
- Thử restore trước demo:
  ```bash
  createdb ticketing_restore
  pg_restore -d ticketing_restore /backup/....dump
  psql -d ticketing_restore -c "select count(*) from inventory;"
  ```
- Redis: AOF đủ; không cần backup nghiệp vụ.
- Cấu hình backup: cron/systemd timer trên host, không trong container DB (tránh mất volume).

## Quan sát

- Log JSON `tracing` → Docker json-file (xoay vòng) hoặc journald.
- Metrics Prometheus `/metrics` nội bộ; scrape bởi Prometheus nếu có, hoặc `curl` định kỳ.
- Dashboard tối thiểu: request rate/latency/5xx, DB pool, queue, orders theo trạng thái, outbox backlog, needs_refund.
- Alert: queue đứng, 5xx > 1%, outbox oldest > 5 phút, needs_refund > 0, Redis/PG down.

## Nút vặn hiệu năng

| Nút | Tác động |
|---|---|
| `DB_MAX_CONNECTIONS` | Tăng → tranh chấp PG; giảm → 503 |
| `QUEUE_ADMIT_PER_SECOND` | Giảm → ít tải DB hơn, hàng chờ lâu |
| `QUEUE_MAX_ACTIVE` | Giới hạn người mua đồng thời |
| `HOLD_TTL_SECONDS` | Giữ chỗ lâu → tồn kho bị giam |
| `SEAT_CACHE_SECONDS` | Cache sơ đồ; trễ dữ liệu |
| PG `shared_buffers`, `work_mem` | Theo RAM |
| Caddy `encode` | Giảm băng thông seat map |

## Runbook nhanh

| Dấu hiệu | Kiểm tra | Làm |
|---|---|---|
| Hàng chờ không nhúc nhích | `ZCARD q:*:active`, log worker | restart worker; xem `QUEUE_MAX_ACTIVE` |
| Nhiều 503 | pool DB, CPU | giảm `QUEUE_ADMIT_PER_SECOND` |
| Không nhận email | `outbox.last_error` | kiểm tra SMTP/hạn mức |
| Nghi bán trùng | chạy I1–I5 | dừng admit (`QUEUE_ADMIT_PER_SECOND=0`), điều tra |
| Seat map chậm | size response, cache hit | kiểm tra nén, index, cache |
| Check-in chậm | lock ticket, DB CPU | kiểm tra index, pool |
