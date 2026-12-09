# 13. Kiểm kê nguồn hiện tại

Mục đích: ghi lại **chính xác những gì đang có** trong repo tại 2026-12-08, trước khi T01 tạo code. Tài liệu này là ảnh chụp (snapshot) để đối chiếu sau này.

## 1. Cây nguồn

```text
ticket-web-stadium/
├── AGENTS.md                  # entrypoint mới (root)
├── README.md                  # index mới (root)
├── POC ... triển khai.md      # bài viết thiết kế
├── ticketing-poc-docs/        # gói đặc tả đầu vào (read-only)
│   ├── AGENTS.md
│   ├── CLAUDE.md
│   ├── README.md
│   ├── docs/01..11
│   ├── db/migrations/0001_init.sql
│   ├── api-spec/openapi.yaml
│   └── infra/{docker-compose.yml,Caddyfile,.env.example}
└── docs/                      # tài liệu hệ thống + plan + AI indexes
    ├── system/00..13
    ├── plan/00..09
    ├── ai/
    └── codexminimal/
```

## 2. Kiểm kê file đặc tả

| File | Nội dung | Trạng thái | Tài liệu hệ thống tương ứng |
|---|---|---|---|
| `ticketing-poc-docs/AGENTS.md` | Stack, luật code, quy trình task | ✅ Đầy đủ | `AGENTS.md`, `docs/ai/rule-registry.md` |
| `ticketing-poc-docs/CLAUDE.md` | Trỏ `AGENTS.md` | ✅ | — |
| `ticketing-poc-docs/README.md` | Mục lục gói | ✅ | `README.md` |
| `ticketing-poc-docs/docs/01-requirements.md` | Vai trò, phạm vi, BR-01..12, US-01..07, NFR-01..07 | ✅ | `docs/system/02-domain-model.md` |
| `ticketing-poc-docs/docs/02-architecture.md` | Container, trách nhiệm, ADR-01..06, failure modes | ✅ | `docs/system/01-architecture.md` |
| `ticketing-poc-docs/docs/03-database.md` | ERD, I1–I5, seed | ✅ | `docs/system/03-data-model.md` |
| `ticketing-poc-docs/docs/04-api.md` | Token, mã lỗi, rate limit | ⚠️ Thiếu vài endpoint/response | `docs/system/04-api-contracts.md` |
| `ticketing-poc-docs/docs/05-flows.md` | Giữ chỗ, nhả chỗ, webhook, queue, OTP, QR, outbox | ✅ | `docs/system/07-runtime-flows.md` |
| `ticketing-poc-docs/docs/06-frontend.md` | Route, session, màn hình, chất lượng | ✅ | `docs/system/06-frontend-nextjs.md` |
| `ticketing-poc-docs/docs/07-security.md` | Checklist, công tắc, PII | ✅ | `docs/system/09-security.md` |
| `ticketing-poc-docs/docs/08-infra.md` | Dockerfile, compose, backup, metrics | ✅ | `docs/system/08-infrastructure.md` |
| `ticketing-poc-docs/docs/09-testing.md` | Tầng test, IT-01..16, k6, report | ✅ | `docs/system/10-testing.md` |
| `ticketing-poc-docs/docs/10-tasks.md` | T01–T18 | ✅ (mức task) | `docs/plan/` (mức subtask) |
| `ticketing-poc-docs/docs/11-assumptions.md` | A-01..08, việc cần người | ✅ | `docs/plan/09-decisions-and-risks.md` |
| `ticketing-poc-docs/db/migrations/0001_init.sql` | 11 bảng | ✅ (chưa chạy) | `docs/system/03-data-model.md` |
| `ticketing-poc-docs/api-spec/openapi.yaml` | 16 path, schema | ⚠️ Thiếu response/operationId | `docs/system/04-api-contracts.md` |
| `ticketing-poc-docs/infra/docker-compose.yml` | 7 service | ✅ bản nháp | `docs/system/08-infrastructure.md` |
| `ticketing-poc-docs/infra/Caddyfile` | Route, header cơ bản | ⚠️ Thiếu CSP | `docs/system/08-infrastructure.md` |
| `ticketing-poc-docs/infra/.env.example` | 27 biến | ✅ bản nháp | `docs/system/08-infrastructure.md` |
| Bài viết POC | Tóm tắt thiết kế/kế hoạch | ✅ | `docs/system/00-overview.md` |

## 3. Kiểm kê asset kỹ thuật (snapshot input)

Bảng dưới mô tả gói đặc tả đầu vào. Asset triển khai thực tế nằm ở `db/`, `api-spec/`, `infra/`; xem mục 4.

### Migration `0001_init.sql`

| # | Bảng | Ghi chú |
|---|---|---|
| 1 | `events` | 1 event POC |
| 2 | `zones` | seated/standing |
| 3 | `orders` | 5 trạng thái |
| 4 | `inventory` | 50k rows |
| 5 | `order_items` | giá snapshot |
| 6 | `purchase_quota` | 0..4 |
| 7 | `payments` | txn unique |
| 8 | `tickets` | unique live/seat |
| 9 | `staff_users` | admin/gate |
| 10 | `checkins` | mọi lần quét |
| 11 | `outbox` | email bền |

Đã có: PK/FK/CHECK/unique/index cơ bản. Chưa có: trigger, partition, audit, `updated_at`.

### OpenAPI

- 16 path; 12 schema; 4 security scheme.
- Có: queue, auth, event, zones, orders, mock gateway, webhook, staff, checkin, stats.
- Thiếu: response lỗi cụ thể, `operationId`, examples, mô tả role admin, `Retry-After`, servers dev/prod.
- Lệch: bài viết dùng `GET /tickets/{id}`; OpenAPI dùng `/orders/{id}/tickets`.

### Compose

| Service | Có | Thiếu |
|---|---|---|
| `caddy` | TLS, route, header | CSP, log rotation |
| `web` | build, env | healthcheck, Dockerfile |
| `server` | image, command | healthcheck, Dockerfile |
| `worker` | image, command | healthcheck, Dockerfile |
| `postgres` | 17, tuning | backup cron |
| `redis` | 7, AOF | — |
| `mailpit` | UI localhost | — |

### Env

27 biến trong `.env.example`; thiếu biến TTL/timeout/metrics/log đề xuất ở `docs/system/08-infrastructure.md`.

## 4. Trạng thái sau triển khai (2026-12-08)

Đã tạo và verify local:

| Hạng mục | Trạng thái | Bằng chứng |
|---|---|---|
| `api/` Cargo workspace (domain/server/worker) | ✅ | `cargo check/test`, Docker build |
| `web/` Next.js app + pages + canvas + QR + staff | ✅ | `pnpm build`, Playwright E2E |
| Dockerfile `api`, `web` | ✅ | `docker build` thành công |
| `Makefile`, `infra/docker-compose.yml`, `Caddyfile`, `.env.example` | ✅ | compose config + full stack verify qua Caddy `:8443` |
| CI GitHub Actions | ✅ file, ⚠️ chưa chạy remote | `.github/workflows/ci.yml` |
| Migration runner + seed 50.000 | ✅ | `server migrate`, `server seed` |
| Config/AppError/middleware/JWT | ✅ | unit tests + smoke |
| Routes/handlers T04–T14 | ✅ phần lớn | E2E + curl |
| Test harness unit/integration/E2E | ✅ | 11 unit + 12 integration + 1 E2E |
| k6 scripts + report | ⚠️ scripts có, chưa chạy | `loadtest/`, `REPORT.md` |
| Metrics/dashboard/alert | ⚠️ metrics cơ bản | `/metrics` counters |
| Backup/restore script | ✅ script, ⚠️ chưa chạy thật | `scripts/backup.sh`, `restore.sh` |
| README vận hành | ✅ | `README.md`, `docs/system/11-operations.md` |
| Design system | ✅ | `DESIGN.md`, tokens trong `web/src/app/globals.css` |

Còn thiếu/partial:
- k6 trên máy 8 vCPU/16 GB; NFR chưa kết luận.
- CI remote; backup/restore thật; demo BTC.
- Human review T07/T09.
- Reclaim/amount-mismatch/queue ghost/OTP atomic đã có integration test; rate-limit mới test core + verify route.
- Metrics chưa phải Prometheus histogram đầy đủ; `/metrics` là counters.
- Deadlock retry 3 lần trong cùng tick chưa triển khai; worker retry ở tick sau.

## 5. Quyết định chuẩn hóa

| Chủ đề | Quyết định | Lý do |
|---|---|---|
| Vị trí tài liệu | Root `docs/` | User chọn |
| Đặc tả gốc | Giữ `ticketing-poc-docs/` read-only | Truy vết |
| BE | Rust profile; workspace `domain/server/worker` | User chọn + spec |
| FE | Next.js App Router (không phải NestJS) | User xác nhận; đã triển khai |
| API contract | OpenAPI là chuẩn | AGENTS priority |
| ID | UUIDv7 | Sortable; đã dùng `Uuid::now_v7()` |
| Migration | Bất biến sau merge | An toàn dữ liệu |
| Plan | Task gốc T01–T18 + subtask Txx.y | Truy vết |

## 6. Lệnh kiểm kê

Chạy lại khi cần xác nhận snapshot:

```bash
find ticketing-poc-docs -type f | sort
grep -c 'CREATE TABLE' ticketing-poc-docs/db/migrations/0001_init.sql   # 11
grep -c '^  /' ticketing-poc-docs/api-spec/openapi.yaml                 # paths (ước lượng)
grep -c '^  [a-z].*:' ticketing-poc-docs/infra/.env.example             # biến
docker compose -f infra/docker-compose.yml config >/dev/null && echo OK
```

## 7. Ghi chú

- Snapshot này **không** thay thế đặc tả gốc; nó chỉ mô tả trạng thái.
- Sau thay đổi lớn, cập nhật bảng trạng thái và index.
- Nếu file nguồn thay đổi, ghi lại ngày và lý do.
