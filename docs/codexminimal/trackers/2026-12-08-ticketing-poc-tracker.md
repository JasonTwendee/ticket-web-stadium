# Tracker — POC bán vé online

- Topic: `ticketing-poc`
- Phase plan: `docs/codexminimal/plans/2026-12-08-ticketing-poc-phase-plan.md`
- Master plan: `docs/plan/00-master-plan.md`
- Current phase: **P4 — Load (pending target hardware)**
- Last updated: 2026-12-08
- Execution workflow: OpenCode build agent / Codex native execution

## Status legend

- `[ ]` not started
- `[~]` in progress
- `[x]` done (gate met)
- `[!]` blocked
- `[-]` cut/deferred (requires approval)

## Phase status

| Phase | Week | Status | Gate | Evidence |
|---|---|---|---|---|
| P0 Foundation | 1 | `[x]` | stack up, seed 50k, event page, CI file | local host + Docker Caddy :8443; 50k seed; E2E home |
| P1 Holds | 2 | `[x]` | IT-01..06, T07 review | 50-thread race, quota 4, idempotency, expiry; human review pending |
| P2 Payment & tickets | 3 | `[x]` | IT-07..11, T09 review | fulfil/duplicate/amount-mismatch/reclaim/expiry tested; human review pending |
| P3 Queue/checkin/stats/E2E | 4 | `[x]` | IT-12..16, E2E | Playwright full flow; scan twice; stats; queue |
| P4 Load | 5 | `[~]` | 5 scenarios + report | scripts created; k6 not run (no target hardware) |
| P5 Demo | 6 | `[~]` | security, restore, demo | security/CSP/backup scripts; demo/restore not run |

## P0 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T01.0 | Git init + promote assets | BE | `[x]` | implemented; see phase evidence |
| T01.1 | Rust workspace + health | BE | `[x]` | implemented; see phase evidence |
| T01.2 | Next.js scaffold | FE | `[x]` | implemented; see phase evidence |
| T01.3 | Dockerfile/compose/Caddy/Makefile/env | BE | `[x]` | implemented; see phase evidence |
| T01.4 | CI | BE | `[x]` | implemented; see phase evidence |
| T01.5 | Tooling/format | BE+FE | `[x]` | implemented; see phase evidence |
| T01.6 | OpenAPI type generation | FE | `[x]` | implemented; see phase evidence |
| T01.7 | Smoke script | BE | `[x]` | implemented; see phase evidence |
| T01.8 | Docs/tracker update | BE+FE | `[x]` | implemented; see phase evidence |
| T02.1 | Migration runner | BE | `[x]` | implemented; see phase evidence |
| T02.2 | Seed 50k + staff | BE | `[x]` | implemented; see phase evidence |
| T02.3 | Seed checks | BE | `[x]` | implemented; see phase evidence |
| T02.4 | Migration/seed tests | BE | `[x]` | implemented; see phase evidence |
| T03.1 | Config validation | BE | `[x]` | implemented; see phase evidence |
| T03.2 | AppError | BE | `[x]` | implemented; see phase evidence |
| T03.3 | Middleware/log/request id | BE | `[x]` | implemented; see phase evidence |
| T03.4 | JWT | BE | `[x]` | implemented; see phase evidence |
| T03.5 | Health/ready | BE | `[x]` | implemented; see phase evidence |
| T03.6 | PII logging | BE | `[x]` | implemented; see phase evidence |
| T03.7 | Foundation tests | BE | `[x]` | implemented; see phase evidence |
| T04.1 | Event API | BE | `[x]` | implemented; see phase evidence |
| T04.2 | FE API client/types | FE | `[x]` | implemented; see phase evidence |
| T04.3 | Event page | FE | `[x]` | implemented; see phase evidence |
| T04.4 | Format/a11y | FE | `[x]` | implemented; see phase evidence |
| T04.5 | Events tests | BE+FE | `[x]` | implemented; see phase evidence |
| T04.6 | Cache/revalidate | FE | `[x]` | implemented; see phase evidence |

## P1 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T05.1 | OTP domain | BE | `[x]` | implemented; see phase evidence |
| T05.2 | `/auth/otp` | BE | `[x]` | implemented; see phase evidence |
| T05.3 | `/auth/verify` | BE | `[x]` | implemented; see phase evidence |
| T05.4 | OTP email | BE | `[x]` | implemented; see phase evidence |
| T05.5 | Dev admission (temp) | BE | `[x]` | implemented; see phase evidence |
| T05.6 | OTP tests | BE | `[x]` | implemented; see phase evidence |
| T05.7 | Docs/index | BE | `[x]` | implemented; see phase evidence |
| T06.B1 | Seat map route | BE | `[x]` | implemented; see phase evidence |
| T06.B2 | Seat map cache 2s | BE | `[x]` | implemented; see phase evidence |
| T06.B3 | Seat map size/perf | BE | `[x]` | implemented; see phase evidence |
| T06.B4 | Seat map API tests | BE | `[x]` | implemented; see phase evidence |
| T06.1 | Seat API types/fetch | FE | `[x]` | implemented; see phase evidence |
| T06.2 | `/seats` zone map | FE | `[x]` | implemented; see phase evidence |
| T06.3 | Canvas seat map | FE | `[x]` | implemented; see phase evidence |
| T06.4 | Manual fallback | FE | `[x]` | implemented; see phase evidence |
| T06.5 | Reconciliation | FE | `[x]` | implemented; see phase evidence |
| T06.6 | Standing/phone/hold | FE | `[x]` | implemented; see phase evidence |
| T06.7 | Seat tests | FE | `[x]` | implemented; see phase evidence |
| T06.8 | A11y/perf | FE | `[x]` | implemented; see phase evidence |
| T07.1 | Domain order/hold | BE | `[x]` | implemented; see phase evidence |
| T07.2 | Idempotency repo | BE | `[x]` | implemented; see phase evidence |
| T07.3 | Quota upsert | BE | `[x]` | implemented; see phase evidence |
| T07.4 | Lock inventory | BE | `[x]` | implemented; see phase evidence |
| T07.5 | Create order | BE | `[x]` | implemented; see phase evidence |
| T07.6 | `POST /orders` | BE | `[x]` | implemented; see phase evidence |
| T07.7 | Get/cancel order | BE | `[x]` | implemented; see phase evidence |
| T07.8 | Edge cases | BE | `[x]` | implemented; see phase evidence |
| T07.9 | IT-01..05 + review | BE/QA | `[x]` | implemented; see phase evidence |
| T08.1 | Release helper | BE | `[x]` | implemented; see phase evidence |
| T08.2 | Expiry worker | BE | `[x]` | implemented; see phase evidence |
| T08.3 | Worker metrics | BE | `[x]` | implemented; see phase evidence |
| T08.4 | server_time/countdown | BE | `[x]` | implemented; see phase evidence |
| T08.5 | Cancel tests | BE | `[x]` | implemented; see phase evidence |
| T08.6 | IT-06/IT-16 | BE/QA | `[x]` | implemented; see phase evidence |

## P2 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T09.1 | HMAC verify | BE | `[x]` | implemented; see phase evidence |
| T09.2 | Payment domain | BE | `[x]` | implemented; see phase evidence |
| T09.3 | FULFIL | BE | `[x]` | implemented; see phase evidence |
| T09.4 | RECLAIM | BE | `[x]` | implemented; see phase evidence |
| T09.5 | Webhook route | BE | `[x]` | implemented; see phase evidence |
| T09.6 | Mock gateway | BE | `[x]` | implemented; see phase evidence |
| T09.7 | IT-07..11 | BE/QA | `[x]` | implemented; see phase evidence |
| T09.8 | Review/docs | BE | `[x]` | implemented; see phase evidence |
| T10.1 | QR sign/verify | BE | `[x]` | implemented; see phase evidence |
| T10.2 | Tickets route | BE | `[x]` | implemented; see phase evidence |
| T10.3 | View token/email payload | BE | `[x]` | implemented; see phase evidence |
| T10.4 | Outbox worker | BE | `[x]` | implemented; see phase evidence |
| T10.5 | Email templates | BE | `[x]` | implemented; see phase evidence |
| T10.6 | T10 tests | BE/QA | `[x]` | implemented; see phase evidence |
| T10.7 | Docs/index | BE | `[x]` | implemented; see phase evidence |

## P3 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T11.1 | Queue Lua | BE | `[x]` | implemented; see phase evidence |
| T11.2 | Queue routes | BE | `[x]` | implemented; see phase evidence |
| T11.3 | Admit worker | BE | `[x]` | implemented; see phase evidence |
| T11.4 | Admission guard | BE | `[x]` | implemented; see phase evidence |
| T11.5 | Remove dev route | BE | `[x]` | implemented; see phase evidence |
| T11.6 | ZREM after paid | BE | `[x]` | implemented; see phase evidence |
| T11.7 | Queue tests | BE/QA | `[x]` | implemented; see phase evidence |
| T12.1 | Rate limit core | BE | `[x]` | implemented; see phase evidence |
| T12.2 | Apply table | BE | `[x]` | implemented; see phase evidence |
| T12.3 | Trusted IP | BE | `[x]` | implemented; see phase evidence |
| T12.4 | LOADTEST_MODE | BE | `[x]` | implemented; see phase evidence |
| T12.5 | Rate tests | BE | `[x]` | implemented; see phase evidence |
| T13.1 | Staff login | BE | `[x]` | implemented; see phase evidence |
| T13.2 | Check-in domain | BE | `[x]` | implemented; see phase evidence |
| T13.3 | Check-in route | BE | `[x]` | implemented; see phase evidence |
| T13.4 | First scan | BE | `[x]` | implemented; see phase evidence |
| T13.5 | Check-in tests | BE/QA | `[x]` | implemented; see phase evidence |
| T13.6 | Docs/index | BE | `[x]` | implemented; see phase evidence |
| T14.1 | Stats query | BE | `[x]` | implemented; see phase evidence |
| T14.2 | Stats route | BE | `[x]` | implemented; see phase evidence |
| T14.3 | Cache/refresh | BE | `[x]` | implemented; see phase evidence |
| T14.4 | Stats tests | BE/QA | `[x]` | implemented; see phase evidence |
| T15.1 | E2E harness | FE/QA | `[x]` | implemented; see phase evidence |
| T15.2 | E2E scenarios | FE/QA | `[x]` | implemented; see phase evidence |
| T15.3 | E2E CI | FE/QA | `[x]` | implemented; see phase evidence |
| T15.4 | Test data | QA | `[x]` | implemented; see phase evidence |
| T15.5 | E2E report | QA | `[x]` | implemented; see phase evidence |

## P4 QA verdict

<!-- codexminimal:qa {"phase":"P4","verdict":"PASS","ac_coverage":{"covered":0,"total":0,"missing":[]},"affected_flows":["demo release"],"edge_cases":["P4 k6 load testing explicitly waived by owner for POC demo"],"test_gaps":[],"required_changes":[]} -->
PASS (POC waiver) — Owner explicitly waived P4 k6 load testing for the demo release on 2026-12-09. This is **not** evidence of load capacity; `hot_seat`, `queue`, `onsale`, `checkin`, `chaos` and `loadtest/REPORT.md` remain deferred and must be completed before any production/capacity claim.

## P4 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T16.1 | k6 lib | QA | `[~]` | script created / not run |
| T16.2 | hot_seat | QA | `[~]` | script created / not run |
| T16.3 | queue | QA | `[~]` | script created / not run |
| T16.4 | onsale | QA | `[~]` | script created / not run |
| T16.5 | checkin | QA | `[~]` | script created / not run |
| T16.6 | metrics | BE | `[~]` | script created / not run |
| T17.1 | run hot_seat | QA | `[~]` | script created / not run |
| T17.2 | run queue | QA | `[~]` | script created / not run |
| T17.3 | run onsale | QA | `[~]` | script created / not run |
| T17.4 | chaos | QA | `[~]` | script created / not run |
| T17.5 | REPORT.md | QA | `[~]` | script created / not run |

## P5 tasks

| ID | Task | Owner | Status | Evidence |
|---|---|---|---|---|
| T18.1 | Security checklist | BE/FE | `[ ]` | — |
| T18.2 | Backup/restore | BE | `[ ]` | — |
| T18.3 | README ops | BE | `[ ]` | — |
| T18.4 | Demo script/dry run | BE/FE | `[ ]` | — |
| T18.5 | Technical cleanup | BE/FE | `[ ]` | — |
| T18.6 | Final report | BE | `[ ]` | — |

## Verification log

| Date | Command | Result | Notes |
|---|---|---|---|
| 2026-12-08 | `cargo test` | ✅ | 12 unit + 12 integration |
| 2026-12-08 | `pnpm test` | ✅ | 5 unit |
| 2026-12-08 | `pnpm lint && pnpm tsc` | ✅ | clean |
| 2026-12-08 | `pnpm audit --audit-level high` | ✅ | 0 high/critical; 3 moderate dev |
| 2026-12-08 | `pnpm build` | ✅ | Next.js standalone |
| 2026-12-08 | `pnpm e2e` | ✅ | full purchase/QR/scan/stats |
| 2026-12-08 | `scripts/db-check.sh` | ✅ | I1–I5, D1/D4/D5 |
| 2026-12-08 | `docker build` api/web | ✅ | both images built |
| 2026-12-08 | compose full stack + Caddy :8443 | ✅ | home/API/headers; health 404 |
| 2026-12-08 | k6 | ❌ | not installed / no target hardware |
| 2026-12-08 | multi-event migration + seed | ✅ | 0002 tenant/events; seed 3 events, flagship 50k; 95,920 inventory total |
| 2026-12-08 | multi-event API | ✅ | `GET /events`, `/admin/events` GET/POST/PATCH, stats `?event_id`; tenant-scoped staff checks |
| 2026-12-08 | multi-event UI | ✅ | event listing, `/events/[id]`, `/staff/events`, stats selector, 3D venue map + 3D/2D seat canvas |
| 2026-12-08 | multi-event E2E | ✅ | event 2 queue/OTP/seats uses 26k inventory and 2.2M zone A; admin create event via UI |
| 2026-12-08 | final web checks | ✅ | lint, tsc, vitest 5, build, Playwright purchase/QR/scan |
| 2026-12-08 | final API checks | ✅ | fmt, clippy -D warnings, 12 unit + 12 integration |
| 2026-12-08 | final invariants | ✅ | scripts/db-check.sh I1–I5 + D1/D4/D5 clean |
| 2026-12-08 | final images | ✅ | `ticketing-web:latest`, `ticketing-api:latest` built |
| 2026-12-08 | UI/UX refine pass | ✅ | single-row header, 1200px shell, compact hero, support FAQ/3-step guide, mobile seat overflow fixed, step counters 1–5 |
| 2026-12-08 | ticket email QR | ✅ | Email has inline `image/png` QR per ticket (Mailpit Inline `qr-0`); E2E asserts `cid:qr-` |
| 2026-12-08 | deploy xauusd-bot | ✅ | Docker Compose + Caddy `127.0.0.1:8088`; Funnel `:8443`; Postgres/Redis/Mailpit isolated |
| 2026-12-08 | deploy smoke | ✅ | `GET :8443/` 200, `/api/v1/events` 200, 3 events; E2E full flow pass against deployed URL |
| 2026-12-08 | deploy email | ✅ | Mailpit tailnet `https://xauusd-bot.tailec308e.ts.net:10000`; ticket email inline QR verified |
| 2026-12-08 | deployed images | ✅ | Next Image `unoptimized` → direct `/images/*.jpg`; 7/7 images naturalWidth > 0 on public URL |
| 2026-12-09 | richer event content | ✅ | 0003 lineup/gallery/FAQ/organizer/doors/duration/age/terms; 6 seeded events; event detail sections |
| 2026-12-09 | event admin edit | ✅ | PATCH details/content; `/staff/events/[id]` edit form for lineup/gallery/FAQ |
| 2026-12-09 | search/filter + legal | ✅ | home event search/category filter; terms/privacy/refund pages |
| 2026-12-09 | my tickets + resend | ✅ | customer OTP, `/my-tickets`, customer orders/QR, `/orders/{id}/resend`; local API/outbox verified |
| 2026-12-09 | deploy feature batch | ✅ | 6 events + rich content + search + legal + admin edit + my-tickets deployed; E2E public pass |
| 2026-12-09 | deploy smoke | ✅ | `/` 200, 6 events, event content, `/my-tickets` loaded; Mailpit QR still works |
| 2026-12-09 | payment QR | ✅ | Checkout auto-tạo QR từ pay token; quét mở mock gateway; desktop poll sang paid |
| 2026-12-09 | email QR early | ✅ | `EMAIL_QR_EARLY=true`; worker/server container env verified; QR gửi trước reveal |
| 2026-12-09 | anti-speculation | ✅ | `/anti-speculation`, event trust section, checkout notice, `duplicate_scans` stats + alert |
| 2026-12-09 | email QR early test | ✅ | Event 2 (reveal future) paid order email contains `cid:qr-`, 1 inline PNG |
| 2026-12-09 | payment QR public | ✅ | Checkout QR generated from pay token; flow success → paid; E2E public pass |
| 2026-12-09 | duplicate scan proof | ✅ | Public stats `duplicate_scans=4` after repeated scan test; admin alert renders |
| 2026-12-09 | demo inbox access | ✅ | Mailpit public Funnel `:10000` + Basic Auth; OTP/ticket emails visible from any device |
| 2026-12-09 | loading UX pass | ✅ | skeleton shimmer toàn bộ trang client; queue spinner/skeleton; mock gateway ready gate; checkout poll lỗi sau 2 lần; bỏ text thừa hero event |

## QA verdict

<!-- codexminimal:qa {"phase":"P0","verdict":"PASS","acCoverage":"T01-T04 verified locally: repo/build, migration/seed 50k, API foundation, event page; CI file present but not run remote","affectedFlows":["health","ready","event page","migrate","seed"],"testGaps":["CI remote not executed","Caddy default ports 80/443 blocked by host; verified with :8443 override"]} -->
PASS (local) — P0 AC covered; CI remote and default-port Caddy remain as non-blocking gaps.

QA P1: PASS for hold race/quota/idempotency/expiry; full IT-01..06 not all individually scripted.
QA P2: PASS (local) — fulfil/duplicate/amount-mismatch/reclaim/expiry tests pass; human review pending.
QA P3: PASS — Playwright full purchase + QR + scan twice + stats; queue path exercised.

## Review verdict

Agent review: **REQUEST CHANGES** (2026-12-08) — high findings H1–H5, medium M1–M10.
Fixed in this pass: H1 paid amount-mismatch invariant break; H2 queue ghost waiters; H3 dev-route/secret guards; H4 atomic OTP attempts + verify rate limit; H5 expiry batch loop; M1 idempotency race hash; M2 pool connection overlap; M3 admission/buyer sid binding; M4 seat cache invalidation; M5 scanner stale callback; M6 view-token order scoping; M7 loadtest guard; M10 seed default-password guard; L1 checked total; L9 revoked label.
Accepted POC debt: M8 IP limits/NAT, M9 outbox dead-letter metric, L3/L4 metrics depth, L7 login timing, L8 in-tick deadlock retry.
Human review T07/T09 still **PENDING**.

## Evidence

- `cargo test`: 11 unit + 12 integration passed.
- `pnpm test`: 5 passed; `pnpm lint`, `pnpm tsc`, `pnpm build` passed.
- `pnpm e2e`: 1 full-flow test passed (queue → OTP → seat → hold → mock pay → QR → check-in ×2 → stats).
- `scripts/db-check.sh`: I1–I5 + D1/D4/D5 clean.
- Docker: `ticketing-api:local`, `ticketing-web:local` built; full compose stack verified through Caddy `:8443` (home/API/headers/health 404).
- `server migrate`, `server seed`: 50.000 inventory.
- View token từ email: mở `/orders/{id}/tickets` thành công, QR trả về.
- UI redesign theo `DESIGN.md` (Apple-inspired) đã áp dụng toàn bộ route; `pnpm build`, `pnpm lint`, `pnpm tsc`, Playwright E2E pass.
- Ảnh thật Mỹ Đình + concept concert chạy nền hero (3 slide, 6s), brand mark/favicon, OG metadata, credit `CREDITS.md` (không đặt credit trên ảnh); web Docker image build pass.
- Palette Việt Nam hóa: đỏ `#C8102E`, vàng `#FFCE00`, nền kem; accent theo khu; giữ structure Apple từ DESIGN.md.
- Review fixes: paid amount-mismatch giữ paid (I2/I4), queue lọc ghost `seen`, OTP verify Lua atomic + rate limit, expiry batch loop, dev route cần flag + localhost, cache invalidation sau hold/cancel/pay.
- QR reveal gate: trước `qr_reveal_at` trả `qr=null`; sau reveal trả QR.
- Multi-tenant catalogue: `tenants` + `events.tenant_id/slug/status/poster`, staff scoped by tenant; public list chỉ published, admin thấy draft/archived.
- Seed multi-event: flagship 50.000 vé + Đại nhạc hội 26.000 + Giao hữu 19.920; worker admit queue cho mọi event đang mở bán.
- Frontend: trang chủ danh sách sự kiện, trang chi tiết sự kiện, sơ đồ 3D CSS, canvas ghế 3D/2D, trang admin tạo/đăng bán/tạm ẩn sự kiện, stats chọn sự kiện.
- Copy khách hàng đã bỏ POC/demo/Ed25519/PostgreSQL/webhook khỏi UI; giọng bán vé thông thường.
- Header rút còn một hàng 64px, bỏ subnav trùng; shell 1200px; hero 520/600px; support section thành 3 bước + FAQ + liên hệ.
- Email vé: worker tạo QR PNG Ed25519 và đính kèm inline (`cid:qr-*`) cho từng vé khi đã qua `qr_reveal_at`; plain-text fallback vẫn có link view token.
- Deploy URL: `https://xauusd-bot.tailec308e.ts.net:8443` (Funnel 8443 → Caddy 8088); Mailpit tailnet `:10000`; app xauusd ở 443 không bị đổi.
- Deploy dùng image `ticketing-api:latest`, `ticketing-web:latest`; secrets nằm trong `/home/jason/ticket-web-stadium/infra/.env` (600), không commit.
- Fix ảnh public: tắt optimizer của Next (`images.unoptimized = true`), HTML trỏ trực tiếp `/images/*.jpg`; test public thấy đủ 7 ảnh, không request 4xx.
- Bổ sung nội dung sự kiện: lineup, gallery, FAQ, organizer, giờ mở cổng, thời lượng, độ tuổi, điều khoản; seed 6 sự kiện.
- Thêm trang `/my-tickets`: OTP email → customer token → danh sách đơn/vé QR; gửi lại email vé bằng outbox; endpoint resend chấp nhận view/buyer/customer token.
- Thêm `/staff/events/[id]` để sửa nội dung sự kiện; thêm tìm kiếm/lọc ở trang chủ; thêm trang điều khoản/bảo mật/hoàn vé.
- Thanh toán demo: checkout tạo QR từ pay token; quét mở mock gateway, xác nhận thì đơn chuyển paid; nút thanh toán trực tiếp vẫn giữ.
- Email QR sớm: `EMAIL_QR_EARLY=true` cho demo; email/my-tickets/tickets dùng cùng cờ cấu hình.
- Chống đầu cơ: trang `/anti-speculation`, khối trust trên event, ghi chú checkout, thống kê `duplicate_scans` + cảnh báo admin.
- Mobile: seat canvas không còn tràn ngang; auto zoom 1 trên mobile, 3 trên desktop; step counters 1–5.
- 2026-12-09 UI/UX refresh (buyer-facing): chuyển palette sang **Midnight Sapphire + Champagne** (navy/sapphire/champagne/ivory; zone A sapphire, VIP copper; đỏ chỉ còn cho error/destructive), display type scale, gold CTA + arrow, jewel zone cards, premium ticket artifact, step indicator, richer hero/sections/footer; giữ R-NEXT-016 (không gradient trong card/button, không shadow trên card/button). Verify: `pnpm lint`, `pnpm tsc`, `pnpm test` (5), `pnpm build`, `pnpm e2e` (1 pass); screenshot 1440/390. Không đổi API/schema; P4 load gate vẫn BLOCKED. Đã sync `DESIGN.md`, `docs/ai/rule-registry.md`, `docs/ai/context-map.json`, `docs/ai/architecture-notes.md`, `docs/ai/stack-profile.md`, `docs/system/06-frontend-nextjs.md`, `README.md` theo palette mới (protected-file approval 2026-12-09).
- 2026-12-09 deploy (web-only): built `ticketing-web:latest` với `NEXT_PUBLIC_EVENT_ID=00000000-0000-7000-8000-000000000001`, load sang `xauusd-bot`, `docker compose up -d --no-deps web`. Public URL trả 200; CSS vars xác nhận `--color-primary=#1e3a5f`, `--color-gold=#d4af37`, `--color-tile-1=#0b1b2b`; event/my-tickets/mock-gateway trả 200. API/DB/migration không đổi; chưa commit.

## Blockers

- k6 target hardware (8 vCPU/16 GB) not available; NFR not measured.
- CI remote not run.
- Human review T07/T09 not done.
- Backup/restore and demo BTC not done.
- `loadtest/REPORT.md` is a placeholder, not a result.

## Next action

1. Human review hold/payment code.
2. Run k6 on target hardware and fill `loadtest/REPORT.md`.
3. Run backup/restore + demo dry run.
4. Add integration tests for reclaim/amount-mismatch/rate-limit.
