# 05. Hạ tầng và DevOps

## Mục tiêu

Dựng toàn bộ hệ thống bằng một lệnh; tách môi trường dev/load/demo; CI chặn lỗi; deploy thủ công có checklist.

## Task tổng quan

| ID | Việc | Phụ thuộc | Gate |
|---|---|---|---|
| INF-01 | Promote compose/Caddy/env từ spec | T01.0 | P0 |
| INF-02 | Dockerfile `api` | T01.1 | P0 |
| INF-03 | Dockerfile `web` | T01.2 | P0 |
| INF-04 | Compose hoàn chỉnh + healthcheck | INF-02/03 | P0 |
| INF-05 | Caddy + header + CSP | INF-04 | P0 |
| INF-06 | Makefile | INF-04 | P0 |
| INF-07 | CI pipeline | INF-02/03 | P0 |
| INF-08 | Local dev workflow | INF-04 | P0 |
| INF-09 | Demo server | P4 | P5 |
| INF-10 | Backup/restore | INF-04 | P5 |

---

## INF-01 — Promote asset

```bash
cp ticketing-poc-docs/infra/docker-compose.yml infra/
cp ticketing-poc-docs/infra/Caddyfile infra/
cp ticketing-poc-docs/infra/.env.example infra/
```

- Giữ nguyên nội dung baseline; commit riêng.
- `infra/.env` copy từ example, gitignore.
- Kiểm tra `docker compose -f infra/docker-compose.yml config` hợp lệ (cần `.env`).

**Đạt:** `docker compose config` không lỗi.

## INF-02 — Dockerfile API

**Yêu cầu**
- Multi-stage: `rust:1.x-bookworm` build → `debian:bookworm-slim` runtime.
- Build context gốc repo.
- `SQLX_OFFLINE=true`; copy `.sqlx`.
- Cache dependencies: copy manifests + dummy source trước.
- `cargo build --release -p server -p worker`.
- Copy `server`, `worker` vào `/usr/local/bin`.
- User `app` UID 10001; `WORKDIR /app`; `EXPOSE 8080`.
- `ENTRYPOINT ["server"]`; compose override `worker`.
- `.dockerignore` loại `web/`, `target/`, `infra/.env`, `.git`, `node_modules`.

**Kiểm tra**
```bash
docker build -f api/Dockerfile -t ticketing-api .
docker run --rm ticketing-api server --help
docker run --rm ticketing-api worker --help
```

**Đạt:** image < 200 MB (mục tiêu); chạy non-root; có hai binary.

**Rủi ro:** `sqlx::migrate!` cần `db/migrations` trong build context; copy đúng đường dẫn hoặc set `MIGRATIONS_DIR`.

## INF-03 — Dockerfile Web

**Yêu cầu**
- `node:22-alpine` (hoặc LTS) + pnpm.
- `pnpm fetch`/`pnpm install --frozen-lockfile`.
- `pnpm build` với `NEXT_PUBLIC_EVENT_ID`.
- Runner copy `.next/standalone`, `.next/static`, `public`.
- User `nextjs` UID 1001; `PORT=3000`; `EXPOSE 3000`.
- `HOSTNAME=0.0.0.0`.

**Kiểm tra**
```bash
docker build -f web/Dockerfile --build-arg NEXT_PUBLIC_EVENT_ID=... -t ticketing-web ./web
docker run --rm -p 3000:3000 ticketing-web
```

**Đạt:** trang chủ 200; image không chứa source/node_modules dev.

## INF-04 — Compose

**Việc làm**
- Giữ service hiện có; thêm:
  - `server` healthcheck: `wget -qO- http://localhost:8080/healthz` hoặc `curl` (cài trong image).
  - `web` healthcheck: `wget -qO- http://localhost:3000/` (nếu có wget) hoặc Node fetch.
  - `depends_on` healthy.
  - log rotation:
    ```yaml
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }
    ```
  - `stop_grace_period: 30s` cho server/worker.
- Không publish PG/Redis.
- Mailpit chỉ `127.0.0.1:8025`.
- `POSTGRES_PASSWORD` từ `.env`.
- `restart: always`.

**Kiểm tra**
```bash
docker compose -f infra/docker-compose.yml up -d --build
docker compose -f infra/docker-compose.yml ps
ss -lntp | grep -E ':(5432|6379|8080|3000)'
```

**Đạt:** 7 service healthy; không port nội bộ public.

## INF-05 — Caddy

**Việc làm**
- Giữ route `/api/*` → server; `/*` → web.
- Header:
  ```caddyfile
  Strict-Transport-Security "max-age=31536000; includeSubDomains"
  X-Content-Type-Options "nosniff"
  Referrer-Policy "no-referrer"
  Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  ```
- Không public `/healthz`, `/readyz`, `/metrics` (không có route).
- `header_up X-Real-IP {remote_host}`.
- Nén zstd/gzip.
- Log access; không log body.

**Kiểm tra**
```bash
curl -I https://localhost/
curl -I https://localhost/api/v1/events/...
docker compose exec server wget -qO- http://localhost:8080/readyz
```

**Đạt:** header đủ; health không public; API qua Caddy.

**Lưu ý CSP:** Next.js có thể cần `'unsafe-inline'` cho bootstrap; nếu dùng nonce, cấu hình trong Next middleware và Caddy. Thử strict trước, fallback có ghi chú.

## INF-06 — Makefile

```make
SHELL := /bin/bash
COMPOSE := docker compose -f infra/docker-compose.yml

up: ; $(COMPOSE) up --build -d
down: ; $(COMPOSE) down
logs: ; $(COMPOSE) logs -f --tail=200
ps: ; $(COMPOSE) ps

migrate: ; $(COMPOSE) exec -T server server migrate
seed: ; $(COMPOSE) exec -T server server seed
db-check: ; ./scripts/db-check.sh

test: ; cd api && cargo test && cd ../web && pnpm test
lint: ; cd api && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cd ../web && pnpm lint && pnpm tsc --noEmit
e2e: ; cd web && pnpm e2e
load: ; cd loadtest && k6 run $(S).js
```

- `make up` chờ healthy (compose `--wait` nếu có).
- Target `reset`: down -v + up + migrate + seed (cảnh báo xóa dữ liệu).

**Đạt:** các lệnh chạy từ root.

## INF-07 — CI

**Việc làm**
- Workflow `ci.yml`:
  - `api`: services PG17/Redis7; fmt, clippy, test, build offline, audit.
  - `web`: pnpm, lint, tsc, test, build, audit.
  - `contracts`: validate OpenAPI, regen types diff.
  - `docker`: build images.
- Cache: `~/.cargo`, `api/target`, pnpm store.
- Timeout job 20 phút.
- Không deploy.
- E2E job riêng (nightly/manual).

**Đạt:** PR mẫu xanh; thời gian hợp lý.

## INF-08 — Local dev

**Việc làm**
- README hướng dẫn:
  ```bash
  cp infra/.env.example infra/.env
  # sửa secret
  make up
  make migrate
  make seed
  ```
- Trust Caddy local CA (hướng dẫn theo OS).
- Mailpit UI.
- Chạy riêng service (không Docker) cho dev nhanh.
- `scripts/reset.sh` cho dev.

**Đạt:** người mới làm theo README chạy được trong 30 phút.

## INF-09 — Demo server

**Việc làm**
- Provision 8 vCPU/16GB/100GB, Linux LTS, Docker.
- Tạo user deploy; SSH key; firewall 80/443/22.
- Trỏ domain; `SITE_ADDRESS`, `PUBLIC_URL`, `APP_ENV=demo`.
- `.env` secret mạnh; SMTP thật.
- `make up/migrate/seed`.
- Caddy TLS; kiểm tra HTTPS.
- Monitoring cơ bản (Prometheus/node_exporter hoặc `docker stats` + log).
- Cron backup.
- Ghi runbook.

**Đạt:** demo URL HTTPS; seed 50k; staff login; email thật.

**Lưu ý:** không bật LOADTEST_MODE trên IP public; nếu cần, firewall chỉ IP k6.

## INF-10 — Backup/restore

**Việc làm**
- Script `scripts/backup.sh`:
  ```bash
  docker compose -f infra/docker-compose.yml exec -T postgres \
    pg_dump -U ticketing -d ticketing -Fc > /backup/ticketing-$(date +%F-%H%M).dump
  find /backup -name 'ticketing-*.dump' -mtime +7 -delete
  ```
- Cron/systemd timer.
- Script `scripts/restore.sh` (có xác nhận).
- Thử restore trước demo; ghi thời gian.

**Đạt:** restore DB trắng; count inventory 50k; I1–I5.

## Checklist hạ tầng

- [ ] `docker compose config` hợp lệ.
- [ ] 7 service healthy.
- [ ] Chỉ 80/443/22 public.
- [ ] Health/ready/metrics không public.
- [ ] Header bảo mật đủ.
- [ ] `make up/migrate/seed/test/lint/e2e/load` chạy.
- [ ] CI xanh.
- [ ] Backup + restore thử.
- [ ] Log xoay vòng.
- [ ] Secret không commit.
