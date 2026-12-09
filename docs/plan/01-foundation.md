# 01. Nền tảng — T01…T04

Phase P0 (tuần 1). Mục tiêu: một repo dựng được bằng một lệnh, DB/seed đúng, API nền có lỗi/log/JWT, trang sự kiện chạy.

**Gate P0:** `make up` đủ service; `https://localhost` mở; CI xanh; `make seed` tạo đúng 50.000 inventory; trang `/` hiển thị khu/giá/còn lại.

---

## T01 — Khung repo

**Phụ thuộc:** không. **Owner:** BE + FE. **Ước lượng:** 2–3 ngày.

### T01.0 Khởi tạo git và promote asset

**Việc làm**
1. `git init`; tạo `.gitignore` gốc:
   ```gitignore
   /target
   **/target
   /web/node_modules
   /web/.next
   /web/out
   /infra/.env
   .env
   .DS_Store
   *.log
   ```
2. Copy asset từ gói đặc tả (giữ nguyên nguồn):
   ```bash
   mkdir -p db/migrations api-spec infra
   cp ticketing-poc-docs/db/migrations/0001_init.sql db/migrations/
   cp ticketing-poc-docs/api-spec/openapi.yaml api-spec/
   cp ticketing-poc-docs/infra/docker-compose.yml infra/
   cp ticketing-poc-docs/infra/Caddyfile infra/
   cp ticketing-poc-docs/infra/.env.example infra/
   ```
3. Kiểm tra checksum/size; không sửa nội dung ở bước này.
4. Commit baseline `chore: import spec assets`.

**Đạt:** `git status` sạch sau commit; `ticketing-poc-docs/` không đổi.

### T01.1 Rust workspace tối thiểu

**File**
```text
api/Cargo.toml
api/rust-toolchain.toml
api/crates/domain/Cargo.toml
api/crates/domain/src/lib.rs
api/crates/server/Cargo.toml
api/crates/server/src/main.rs
api/crates/worker/Cargo.toml
api/crates/worker/src/main.rs
```

**Việc làm**
- Workspace `resolver = "2"`, members `crates/domain`, `crates/server`, `crates/worker`.
- `domain` lib rỗng có version.
- `server` dùng `clap` với subcommand `serve|migrate|seed`; `serve` bind `0.0.0.0:8080`, route `/healthz`, `/readyz` (readyz tạm 200).
- `worker` in log "worker started" và chờ SIGTERM.
- Bật clippy deny ở `server`/`worker`:
  ```rust
  #![deny(clippy::unwrap_used, clippy::expect_used)]
  ```
  (test được `#[allow]`).
- `cargo fmt`, `cargo clippy -- -D warnings`, `cargo test` xanh.

**Đạt:** `cargo run -p server -- --help`; `curl localhost:8080/healthz` 200; `cargo run -p worker` chạy và tắt sạch.

### T01.2 Next.js scaffold

**File**
```text
web/package.json
web/pnpm-lock.yaml
web/next.config.ts
web/tsconfig.json
web/eslint.config.*
web/postcss.config.*
web/tailwind.config.ts
web/src/app/layout.tsx
web/src/app/page.tsx
web/src/app/globals.css
web/src/app/error.tsx
web/src/app/not-found.tsx
web/src/app/loading.tsx
web/vitest.config.ts
web/playwright.config.ts
```

**Việc làm**
- Next.js 16.x bản vá mới nhất, App Router, TS strict (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`).
- Tailwind, ESLint, Vitest, Playwright.
- `next.config.ts`: `output: "standalone"`, `typedRoutes` nếu ổn định, headers bảo mật cơ bản nếu không làm ở Caddy.
- `layout.tsx`: metadata tiếng Việt, font `next/font` subset Vietnamese, import globals.
- `page.tsx`: placeholder có heading + trạng thái.
- `package.json` scripts: `dev`, `build`, `start`, `lint`, `tsc`, `test`, `e2e`, `openapi:types`.
- `pnpm` lock committed; Node LTS trong `.nvmrc`.

**Đạt:** `pnpm build` standalone; `pnpm lint`; `pnpm tsc --noEmit`; `pnpm test` (có 1 test placeholder).

### T01.3 Dockerfile, compose, Caddy, env, Makefile

**File**
```text
api/Dockerfile
web/Dockerfile
api/.dockerignore
web/.dockerignore
infra/docker-compose.yml
infra/Caddyfile
infra/.env.example
Makefile
```

**Việc làm**
- `api/Dockerfile` multi-stage; context gốc repo; `SQLX_OFFLINE=true`; copy `.sqlx` (khi có); hai binary trong `PATH`; non-root.
- `web/Dockerfile` multi-stage; standalone; non-root; build arg `NEXT_PUBLIC_EVENT_ID`.
- Compose: thêm healthcheck `server` (`/healthz`), `web` (HTTP 3000), log rotation; giữ postgres/redis/mailpit.
- Caddy: bổ sung CSP; giữ HSTS/nosniff/referrer; route `/api/*`; không public health/metrics.
- `.env.example`: bổ sung biến mới (mục 08-infra) với placeholder.
- Makefile:
  ```make
  up: ; docker compose -f infra/docker-compose.yml up --build -d
  down: ; docker compose -f infra/docker-compose.yml down
  migrate: ; docker compose -f infra/docker-compose.yml exec -T server server migrate
  seed: ; docker compose -f infra/docker-compose.yml exec -T server server seed
  test: ; cd api && cargo test && cd ../web && pnpm test
  lint: ; cd api && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cd ../web && pnpm lint && pnpm tsc --noEmit
  e2e: ; cd web && pnpm e2e
  load: ; cd loadtest && k6 run $(S).js
  ```
- `.env` copy từ example, không commit.

**Đạt:** `make up` đủ 7 service healthy; `https://localhost` mở; `docker compose ps` không có port PG/Redis public; `make down` sạch.

### T01.4 CI

**File:** `.github/workflows/ci.yml` (hoặc provider đã chốt).

**Việc làm**
- Job `api`: service PG17/Redis7; `cargo fmt --check`, clippy, test, `SQLX_OFFLINE=true cargo build`, `cargo audit`.
- Job `web`: pnpm install frozen, lint, tsc, test, build, `pnpm audit`.
- Job `contracts`: validate OpenAPI; regen types; `git diff --exit-code`.
- Job `docker`: build cả hai image (cache).
- Cache Cargo/pnpm.
- Không cần secret thật.

**Đạt:** PR đầu tiên CI xanh; thời gian < 15 phút (mục tiêu).

### T01.5 Tooling và quy ước

- `rustfmt.toml`, `clippy.toml` (nếu cần), `.editorconfig`.
- ESLint + Prettier (hoặc Biome nếu chốt; mặc định ESLint + Prettier).
- `web/.env.example` với `NEXT_PUBLIC_EVENT_ID`, `INTERNAL_API_URL`.
- `docs/ai/` đã có; cập nhật index sau khi code xuất hiện.

**Đạt:** `make lint` chạy từ root.

### T01.6 OpenAPI type generation

- Script `web/package.json`: `openapi:types`: `openapi-typescript ../api-spec/openapi.yaml -o src/lib/api/schema.d.ts`.
- Sinh file; commit.
- CI kiểm tra file không lệch.
- `src/lib/api/client.ts` placeholder typed fetch.

**Đạt:** `pnpm openapi:types` chạy; import type từ schema không lỗi.

### T01.7 Smoke test

- Script `scripts/smoke.sh` (hoặc Make target): `curl -f https://localhost/healthz`? Health không public; dùng `docker compose exec server curl localhost:8080/healthz`; `curl -f https://localhost/` 200; API event 404/200 tùy T04.
- Chạy trong CI docker job.

**Đạt:** smoke xanh local + CI.

### T01.8 Cập nhật docs/tracker

- README: trạng thái T01 xong.
- `docs/ai/project-index.md`: entrypoint thật.
- Tracker: tick T01, ghi quyết định (CI provider, UUID, edition).

**Đạt:** tracker khớp thực tế.

---

## T02 — Database và seed

**Phụ thuộc:** T01.1, T01.3. **Owner:** BE. **Ước lượng:** 1–2 ngày.

### T02.1 Migration runner

**File:** `api/crates/server/src/commands/migrate.rs`, `api/crates/domain/src/repo/pg/migrate.rs` (nếu cần).

**Việc làm**
- `server migrate` dùng `sqlx::migrate!("../../../db/migrations")` (tính từ `api/crates/server`; xác nhận compile).
- Kết nối `DATABASE_URL`; chạy migration; log số bản đã áp dụng.
- Idempotent; lỗi rõ ràng; exit code khác 0.
- CI job DB trắng chạy migrate.

**Đạt:** DB trắng → migrate → 11 bảng; chạy lại không lỗi.

### T02.2 Seed

**File:** `api/crates/server/src/commands/seed.rs`.

**Việc làm**
- Từ chối nếu `APP_ENV=production`.
- Trong một transaction:
  - `TRUNCATE checkins, tickets, payments, order_items, inventory, orders, purchase_quota, outbox, staff_users, zones, events RESTART IDENTITY CASCADE` (thứ tự an toàn).
  - Insert event `EVENT_ID`, `sale_opens_at=now()`, `starts_at=now()+30d`, `qr_reveal_at=now()`.
  - Insert 6 zone theo bảng seed.
  - Insert inventory bằng `generate_series`:
    - Seated: rows `R01..R40` (A/B), `R01..R30` (C/D), seats 1..250/300.
    - Standing: row `GA`, seats 1..2000/10000.
  - Insert staff `admin`, `gate1` với Argon2id hash từ env (spawn_blocking).
- Log tổng theo zone; kiểm tra `count = 50000` trước commit, nếu sai rollback.
- Chạy lại được; không log mật khẩu.

**Đạt:** `make seed` in bảng tổng; `count(inventory)=50000`; login staff (khi có API) dùng được hash.

### T02.3 Kiểm tra seed

**File:** `api/crates/server/src/commands/seed.rs` (assert) + `scripts/db-check.sql`.

**Việc làm**
- Query D1/D2 (mục 03-data-model) trong script.
- `make seed` chạy check sau commit; fail nếu lệch.

**Đạt:** D1/D2 khớp; chạy seed lần 2 vẫn 50.000 (không nhân đôi).

### T02.4 Test migration/seed

- Integration test: DB trắng → migrate → seed → assert counts.
- Test seed từ chối production.
- Test chạy lại.

**Đạt:** `cargo test -p server seed` xanh.

---

## T03 — Nền API

**Phụ thuộc:** T01.1. **Owner:** BE. **Ước lượng:** 2 ngày.

### T03.1 Config có kiểm tra

**File:** `api/crates/server/src/config.rs`, `api/crates/worker/src/config.rs` (dùng chung helper trong `domain` nếu hợp lý).

**Việc làm**
- Struct `Config` với đầy đủ biến (mục 05-backend).
- Helper parse env; lỗi rõ tên biến.
- Validate secret, QR key, TTL, max vé, LOADTEST_MODE, PAYMENT_PROVIDER.
- Không log giá trị secret; log bản đã che.
- Test: secret yếu → lỗi; LOADTEST_MODE + production → lỗi; QR key sai độ dài → lỗi.

**Đạt:** server từ chối khởi động với config xấu; test config xanh.

### T03.2 AppError

**File:** `api/crates/server/src/error.rs`, `api/crates/domain/src/error.rs`.

**Việc làm**
- `DomainError` (thiserror).
- `AppError` + `IntoResponse` trả đúng envelope/mã.
- `404` cho sai chủ; `503` cho DB/Redis; `429` có `Retry-After`.
- Log internal error với request_id; không lộ chi tiết.
- Test mapping từng mã.

**Đạt:** test error contract; không có `unwrap` trong handler.

### T03.3 Middleware nền

**File:** `api/crates/server/src/http/{request_id,timeout,body_limit,metrics}.rs`, `app.rs`.

**Việc làm**
- Request ID UUID; echo header; span tracing.
- Timeout 10 s; body limit 64 KB.
- Catch panic → 500 generic.
- Trace JSON; log method/path/status/latency.
- Không log body.

**Đạt:** request có `X-Request-Id`; body >64KB → 413; timeout cấu hình được; panic test trả 500.

### T03.4 JWT

**File:** `api/crates/server/src/auth/{jwt,extractors}.rs`.

**Việc làm**
- Encode/decode HS256; claims `typ`, `exp`, `iat`.
- Struct cho adm/buyer/pay/view/staff.
- Extractor Axum; lỗi 401/403 đúng.
- Test: đúng/sai typ, hết hạn, chữ ký sai, thiếu token.
- Helper cấp token cho test/dev.

**Đạt:** test JWT xanh; extractor dùng được ở route mẫu.

### T03.5 Health/ready

- `/healthz` 200 ngay.
- `/readyz`: `SELECT 1` + Redis `PING`; 200/503; timeout ngắn.
- Không public qua Caddy.
- Compose healthcheck dùng.

**Đạt:** readyz 503 khi tắt Redis/PG; 200 khi đủ.

### T03.6 Logging và PII

- Che email/phone helper; không log token/OTP/QR.
- Test helper che.
- Chuẩn log JSON.

**Đạt:** log mẫu không có PII.

### T03.7 Test nền

- Config, error, JWT, health, middleware.
- `cargo test` xanh; clippy sạch.

**Đạt:** `make lint test` xanh.

---

## T04 — Trang sự kiện

**Phụ thuộc:** T02, T03. **Owner:** BE + FE. **Ước lượng:** 1–2 ngày.

### T04.1 API `GET /api/v1/events/{id}`

**File:** `api/crates/server/src/routes/events.rs`, `api/crates/domain/src/repo/pg/{events,zones}.rs`.

**Việc làm**
- Query event + zones + count available (một query hoặc hai).
- Trả `server_time` (DB `now()` hoặc app UTC; thống nhất DB).
- 404 nếu không có.
- Không cần auth.
- Test: event đúng; zone count khớp; 404.

**Đạt:** response khớp schema OpenAPI `Event`; test xanh.

### T04.2 FE API client + types

- Sinh type từ OpenAPI (T01.6).
- `lib/api/client.ts` typed; `lib/api/errors.ts` map mã.
- `features/event/api.ts` fetch server-side qua `INTERNAL_API_URL`.
- Không hardcode URL client.

**Đạt:** type check; gọi API thật trong compose.

### T04.3 Trang `/`

**File:** `web/src/app/page.tsx`, `features/event/*`, `components/*`.

**Việc làm**
- Server Component, `revalidate = 5`.
- Hiển thị tên, địa điểm, thời gian, countdown, zones (giá, còn lại).
- Khu hết vé mờ; CTA `/queue`.
- Metadata; responsive 360 px.
- Loading/error/empty.

**Đạt:** `https://localhost` hiển thị đúng; countdown; 360 px không tràn.

### T04.4 Định dạng và a11y

- `format.ts`: tiền `vi-VN`, ngày `Asia/Ho_Chi_Minh`.
- Countdown dùng server_time; `aria-live` khi gần hết.
- Keyboard/focus; contrast.

**Đạt:** test format; Lighthouse a11y cơ bản.

### T04.5 Test

- BE: route event.
- FE: Vitest format; Playwright render trang chủ (API mock hoặc compose).
- E2E smoke.

**Đạt:** test xanh.

### T04.6 Cache/revalidate

- `fetch(..., { next: { revalidate: 5 } })`.
- Không cache khi API lỗi; fallback thông báo.
- Kiểm tra số còn lại cập nhật sau 5 s.

**Đạt:** reload sau 5 s thấy thay đổi; không cache vĩnh viễn.

---

## Gate P0 checklist

- [ ] `git status` sạch; baseline asset đã commit.
- [ ] `make up` 7 service healthy; `https://localhost` 200.
- [ ] `make migrate` + `make seed`; `count(inventory)=50000`.
- [ ] `make lint test` xanh.
- [ ] CI xanh (api/web/contracts/docker).
- [ ] `/healthz`, `/readyz` đúng; không public.
- [ ] Trang `/` hiển thị event + zone + giá + còn lại.
- [ ] OpenAPI type sinh lại không diff.
- [ ] Tracker cập nhật; quyết định D1–D3 ghi lại.
