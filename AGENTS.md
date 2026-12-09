# AGENTS.md — POC bán vé online (Rust + Next.js)

Entrypoint cho Codex / OpenCode / Claude Code. Giữ file này ngắn; chi tiết nằm trong `docs/ai/`, `docs/system/`, `docs/plan/`.

## 1. Dự án là gì

POC nền tảng bán vé online: **1 tenant Mỹ Đình, nhiều sự kiện**, sự kiện flagship **50.000 vé**, backend Rust, frontend Next.js. Mục tiêu số một: **không bao giờ bán trùng ghế**. Mục tiêu số hai: chịu tải khi mở bán.

**Trạng thái hiện tại (2026-12-08): đã có mã nguồn end-to-end.**
- Đặc tả đầu vào: `ticketing-poc-docs/` (read-only).
- Hệ thống: `api/` (Rust), `web/` (Next.js), `db/migrations/`, `infra/`, `loadtest/`.
- Tài liệu hệ thống: `docs/system/`.
- Kế hoạch + tracker: `docs/plan/`, `docs/codexminimal/`.
- Đã verify local: cargo test, pnpm test/lint/tsc/build, Playwright E2E, Docker build, full compose stack qua Caddy, `scripts/db-check.sh`.
- Chưa verify: k6 trên máy đích, CI remote, backup/restore, demo BTC, human review T07/T09.

Đọc tracker trước khi làm task mới. Không giả định mọi thứ trong plan đã xong; đối chiếu code + tracker.

## 2. Thứ tự ưu tiên khi tài liệu mâu thuẫn

1. `db/migrations/*.sql` (hiện tại: `db/migrations/0001_init.sql`)
2. `api-spec/openapi.yaml`
3. `docs/system/07-runtime-flows.md` (nguồn gốc: `ticketing-poc-docs/docs/05-flows.md`)
4. `docs/system/02-domain-model.md` (nguồn gốc: `ticketing-poc-docs/docs/01-requirements.md`)
5. Các tài liệu còn lại trong `docs/system/` và `docs/plan/`
6. `ticketing-poc-docs/` (đặc tả gốc, giữ nguyên để truy vết)

Gặp mâu thuẫn: báo lại, không tự lờ đi. Xem danh sách mâu thuẫn đã biết ở `docs/system/12-traceability.md`.

## 3. Stack bắt buộc

**Backend (`api/`)**
- Rust stable, Tokio, Axum 0.8, SQLx, redis (async), serde, tracing, lettre, ed25519-dalek, jsonwebtoken, argon2, thiserror.
- PostgreSQL 17, Redis 7.
- `Cargo.lock` committed. Thêm crate mới phải ghi lý do trong PR.

**Frontend (`web/`)**
- Next.js 16.x (bản vá mới nhất), App Router, TypeScript strict, Tailwind CSS, pnpm.
- `pnpm-lock.yaml` committed. Thêm dependency mới phải ghi lý do trong PR.

**Hạ tầng**
- Caddy 2, Mailpit, Docker Compose, k6.
- Một máy chủ demo: 8 vCPU, 16 GB RAM, SSD 100 GB.

## 4. Cấu trúc repo đích

```text
AGENTS.md
README.md
docs/
  ai/                 # CodexMinimal indexes, profile, rules
  system/             # tài liệu hệ thống hiện tại
  plan/               # kế hoạch triển khai chi tiết
  codexminimal/       # phase plan, tracker, runtime state
api/                  # Cargo workspace
  crates/domain/      # kiểu dữ liệu, luật nghiệp vụ, repo (SQLx/Redis), không phụ thuộc HTTP
  crates/server/      # Axum: routes, middleware, JWT, subcommand migrate/seed
  crates/worker/      # nhả ghế, outbox, admit hàng chờ
web/                  # Next.js App Router
db/migrations/
api-spec/openapi.yaml
infra/                # docker-compose.yml, Caddyfile, .env.example
loadtest/             # kịch bản k6
ticketing-poc-docs/   # đặc tả đầu vào, chỉ đọc
```

`server` và `worker` dùng chung code truy cập dữ liệu trong `domain::repo`. Không tạo crate thứ tư nếu chưa được duyệt.

## 5. Lệnh chuẩn (tạo ở T01, giữ luôn chạy được)

```text
make up        # docker compose up --build
make migrate   # server migrate
make seed      # server seed (50.000 vé + tài khoản staff)
make test      # cargo test + pnpm test
make lint      # cargo fmt --check, cargo clippy -D warnings, pnpm lint, tsc --noEmit
make e2e       # Playwright trên môi trường compose
make load S=<scenario>
```

## 6. Luật code chung

1. Không `unwrap()`/`expect()` trong đường xử lý request. Lỗi đi qua `AppError`, ánh xạ sang mã lỗi trong `docs/system/04-api-contracts.md`.
2. Mọi thay đổi trạng thái ghế, đơn, vé, hạn mức nằm trong **một** transaction. Không gọi mạng (email, Redis, HTTP) khi đang mở transaction.
3. SQL dùng tham số, không nối chuỗi. Dùng macro `sqlx::query!`/`query_as!` và commit thư mục `.sqlx` (`cargo sqlx prepare`).
4. Giá tiền là số nguyên VND (`i64`/`BIGINT`). Server tự tính tổng, không tin giá từ client.
5. Thời gian lưu `TIMESTAMPTZ` (UTC), hiển thị `Asia/Ho_Chi_Minh`. Hạn giữ chỗ tính theo đồng hồ của database.
6. Không log OTP, token, mật khẩu, payload QR. Email và số điện thoại phải che khi log.
7. Không sửa migration đã merge. Thay đổi schema bằng file migration mới.
8. Mọi giá trị cấu hình đọc từ biến môi trường trong `infra/.env.example`.
9. Chữ hiển thị cho người dùng là tiếng Việt; tên biến, comment, commit là tiếng Anh.

## 7. Profile rules

### 7.1 Rust profile (BE)

- Phụ thuộc một chiều: `server` → `domain`, `worker` → `domain`. `domain` không phụ thuộc `axum`, `tower`, `lettre`, `jsonwebtoken`.
- `domain` dùng `thiserror` cho lỗi nghiệp vụ; `server` map sang `AppError` + HTTP code. Không rò `sqlx::Error` ra response.
- Cấm `unwrap`/`expect`/`panic!` trong handler, service, repo. Bật `#![deny(clippy::unwrap_used, clippy::expect_used)]` cho `server`/`worker`; ngoại lệ phải có comment và nằm ngoài request path.
- Mọi truy vấn ghi/đọc có tranh chấp nằm trong `domain::repo`; handler không tự mở transaction.
- SQLx: implementation hiện tại dùng `query_as`/`query_scalar` runtime có tham số (không nối chuỗi) để giữ build không phụ thuộc DB; `.sqlx` compile-time macro là hướng chuẩn hóa tiếp theo khi có CI DB ổn định. Mọi query nằm trong `domain::repo`.
- ID mới dùng UUIDv7 (`Uuid::now_v7()`) để sortable; ID sự kiện seed cố định.
- Background job idempotent, dùng `FOR UPDATE SKIP LOCKED` hoặc Lua atomic; không giả định chỉ có một worker.
- Test tranh chấp phải chạy PostgreSQL/Redis thật, không mock.

### 7.2 Next.js profile (FE)

- App Router; Server Component là mặc định, `"use client"` chỉ ở leaf tương tác.
- TypeScript strict; cấm `any`; mọi API call đi qua client có kiểu sinh từ `api-spec/openapi.yaml`.
- Tổ chức feature-based: `src/app` cho route, `src/features/<domain>` cho logic màn hình, `src/components/ui` cho primitive, `src/lib` cho API/session/format.
- Không đặt luật nghiệp vụ trong component. Server là nguồn sự thật; client chỉ hiển thị và validate sớm.
- Token/session theo `docs/system/06-frontend-nextjs.md`; token view đọc từ `location.hash` rồi xóa khỏi URL.
- Mobile-first từ 360 px; vùng chạm ≥ 44 px; đủ tương phản; dùng được bằng bàn phím.
- Tiền định dạng `vi-VN`; chữ hiển thị tiếng Việt.
- Không log token/OTP/QR; không đưa secret vào `NEXT_PUBLIC_*`.
- Chỉ dùng pnpm; không commit `node_modules`, `.next`, build output.
- Tuân `DESIGN.md` + override Việt Nam hóa: đỏ `#C8102E`, vàng `#FFCE00`, nền kem; accent theo khu A–D/VIP/GA; không shadow trên card/button (shadow chỉ cho vé/artifact); body 17px; CTA pill; section 80px; focus ring vàng `#FFB703`.

## 8. Quy trình mỗi task

1. Làm đúng một task trong `docs/plan/`, theo thứ tự phụ thuộc.
2. Đọc `docs/ai/context-map.json` và index liên quan trước khi tìm kiếm rộng.
3. Viết test cho tiêu chí nghiệm thu trước hoặc cùng lúc với code.
4. Chạy `make lint test`. Test tranh chấp chạy trên PostgreSQL thật.
5. Cập nhật tracker `docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md` và `docs/codexminimal/current-work.json`.
6. Ghi 2–3 dòng: đã làm gì, còn gì, quyết định nào phát sinh.

## 9. Không được tự ý làm

- Đổi stack, tách microservice, thêm message broker.
- Chuyển nguồn sự thật của ghế sang Redis.
- Nới lỏng hoặc xóa test để qua CI.
- Tích hợp cổng thanh toán thật, gửi email hàng loạt, dùng dữ liệu khách hàng thật.
- Deploy lên server hoặc đưa secret vào repo khi chưa được yêu cầu.
- Sửa `ticketing-poc-docs/` (đặc tả đầu vào) trừ khi được yêu cầu rõ ràng.

Dừng lại và hỏi khi: tiêu chí nghiệm thu không thể đạt như mô tả, cần đổi schema theo hướng phá vỡ dữ liệu, cần quyền truy cập/tài khoản bên ngoài, hoặc cần sửa protected file.

## 10. Protected files

Đọc `docs/ai/protected-files.md` trước khi sửa. Các nhóm chính:

- `db/migrations/**` — migration đã merge là bất biến.
- `api-spec/openapi.yaml` — hợp đồng API công khai.
- `DESIGN.md` — design system/token của UI.
- `infra/.env`, `infra/.env.*` — secret.
- `AGENTS.md`, `docs/ai/**` — luật và index của agent.
- `Cargo.lock`, `pnpm-lock.yaml`, `Makefile`, `.github/workflows/**` — hợp đồng build/CI.

<!-- CODEXMINIMAL:ROUTING START -->
## Always-On Task Router Protocol

Before any non-trivial task, internally classify the request, choose the smallest suitable skill, then decide whether to proceed, ask first, or block.

Use `task-router` for ambiguous, risky, multi-step, protected, refactor, review, scan, or orchestration work. For trivial requests, answer directly.

Default feature intake:
1. `idsd-orchestrator`
2. `repo-phase-orchestrator`
3. Native tool execution (Codex CLI, OpenCode build agent, or Claude Code session)

Do not jump from a rough feature prompt straight into coding. Capture intent, decision evidence, acceptance evidence, and phase boundaries first. Ask first if the task touches protected files, architecture boundaries, env/deploy/database, CI/CD, public API contracts, or wide multi-module changes.
<!-- CODEXMINIMAL:ROUTING END -->

<!-- CODEXMINIMAL:MODEL_ROUTING START -->
## Model Routing

Default to the cheapest capable model and effort. Escalate only when risk justifies it: complex architecture, multi-module changes, failing tests with unclear cause, database/env/deploy work, or protected boundaries. Never escalate without a concrete reason.
<!-- CODEXMINIMAL:MODEL_ROUTING END -->

<!-- CODEXMINIMAL:CONTEXT_BUDGET START -->
## Context Budget

Start with the smallest budget that can answer the task:
- `low`: indexes plus up to 5 files
- `medium`: indexes plus up to 12 files
- `high`: only for risky, ambiguous, or multi-module work

Do not broad-scan under `low`. If confidence stays low after budget is exhausted, reroute or ask. Rely on the tool's built-in auto-compaction for long sessions; do not manage compaction by hand.
<!-- CODEXMINIMAL:CONTEXT_BUDGET END -->

<!-- CODEXMINIMAL:SEARCH_POLICY START -->
## Search Policy

Always go index-first:
1. `docs/ai/context-map.json`
2. `docs/ai/project-index.md`
3. relevant `docs/ai/*-index.md`
4. indexed files
5. local folders
6. repository-wide search only as last resort

Treat `docs/ai/` as the primary navigation layer. If source code conflicts with an index, trust source code and update the index afterward. If indexes are missing or stale, use `project-indexer`.
<!-- CODEXMINIMAL:SEARCH_POLICY END -->

<!-- CODEXMINIMAL:SKILL_POLICY START -->
## Skill Selection Policy

Use the smallest suitable skill:
- `project-init`: sync `AGENTS.md`, `docs/ai`, `docs/codexminimal`, durable rules, and protected-file guidance
- `project-indexer`: build or repair repository indexes and `context-map.json`
- `idsd-orchestrator`: default gate for intent contract, decision ledger, acceptance evidence, and phase-plan handoff; select `solution_challenger`, `system_designer`, `senior_qa` quality gates only when they add confidence
- `repo-phase-orchestrator`: write the phase plan and tracker, then hand off execution
- profile-specific skills only when `docs/ai/stack-profile.md` shows an active profile; default to `generic`

Prefer deterministic local helpers for repetitive repo operations; fall back to prompt-only work when helpers are missing or blocked. Do not use a broader skill when a narrower one is sufficient.
<!-- CODEXMINIMAL:SKILL_POLICY END -->

<!-- CODEXMINIMAL:TESTING_SPEC START -->
## Testing Specification

Use the repository's native test entrypoints and layout. Run targeted tests first, then broader lint/build checks only as needed.

- Rust: `cargo test -p <crate>`, then `cargo fmt --check`, `cargo clippy -- -D warnings`.
- Web: `pnpm test`, `pnpm lint`, `pnpm tsc --noEmit`, `pnpm build`.
- Integration: PostgreSQL 17 + Redis 7 thật; chạy invariants I1–I5 sau test tranh chấp.
- E2E: Playwright trên compose.
- Load: k6 từ máy khác; `409 SOLD_OUT`/`SEAT_UNAVAILABLE` không tính lỗi.
<!-- CODEXMINIMAL:TESTING_SPEC END -->

<!-- CODEXMINIMAL:PROTECTED_FILES START -->
## Protected Files Policy

Before editing, read `docs/ai/protected-files.md`. If a required change touches a protected file, stop, explain why, and ask for explicit approval first.
<!-- CODEXMINIMAL:PROTECTED_FILES END -->

<!-- CODEXMINIMAL:USER_RULE_MUTATION START -->
## User Rule Mutation Policy

When the user changes a durable rule, persist it immediately in `docs/ai/rule-registry.md` and related generated docs. Treat repeated user-confirmed feedback as durable: write it into the rule registry directly.
<!-- CODEXMINIMAL:USER_RULE_MUTATION END -->
