# Module Index

> Trạng thái: **implemented** (P0–P3); test/load gaps theo tracker.

## Backend

| Module | Path | Routes/Services | Repos | Tests | Notes |
|---|---|---|---|---|---|
| Domain models | `api/crates/domain/src/model/mod.rs` | structs/enums | — | unit | event, zone, inventory, order, payment, ticket |
| Hold/quota/payment | `api/crates/domain/src/repo/pg/{orders,payments}.rs` | create_hold, release, FULFIL, RECLAIM | PG | core.rs | T07/T09 |
| QR | `api/crates/domain/src/rules/qr.rs` | sign/verify Ed25519 | — | unit + E2E | T10 |
| HMAC/OTP/hash | `api/crates/domain/src/rules/{hmac,otp,util}.rs` | webhook, OTP, request hash | — | unit | T03/T05/T09 |
| Events/zones | `api/crates/domain/src/repo/pg/events.rs` | event, zones, seats | PG | smoke | T04/T06 |
| Tickets/checkin | `api/crates/domain/src/repo/pg/{tickets,staff}.rs` | list, mark_used, checkin | PG | core.rs | T10/T13 |
| Stats/outbox | `api/crates/domain/src/repo/pg/{stats,outbox}.rs` | stats, claim/retry | PG | smoke/core | T10/T14 |
| Redis queue/OTP/rate/cache | `api/crates/domain/src/repo/redis/` | Lua queue, OTP, fixed window, seat cache | Redis | core.rs | T05/T06/T11/T12 |
| Server routes | `api/crates/server/src/routes/` | all `/api/v1/*` | — | E2E + curl | T03–T14 |
| Auth | `api/crates/server/src/auth/` | JWT, password | — | unit | T03/T13 |
| HTTP middleware | `api/crates/server/src/{error.rs,http/}` | AppError, metrics | — | smoke | T03 |
| Commands | `api/crates/server/src/{main.rs,commands/seed.rs}` | serve/migrate/seed | PG | manual | T01/T02 |
| Worker jobs | `api/crates/worker/src/jobs/` | expiry, outbox, admit | PG/Redis | core/manual | T08/T10/T11 |

## Frontend

| Module | Path | Screens | Logic | Related Tests | Notes |
|---|---|---|---|---|---|
| App shell | `web/src/app/layout.tsx` | all | metadata/font | build | T01 |
| Event + countdown | `web/src/features/event/` | `/` | server fetch, countdown | E2E | T04 |
| Queue | `web/src/features/queue/` | `/queue` | join/poll/admit | E2E | T11 |
| Seats | `web/src/features/seats/` | `/seats/[zoneId]` | canvas, selection | E2E | T06 |
| Staff scanner | `web/src/features/staff/` | `/staff/scan` | dynamic QR camera | build | T13 |
| Verify page | `web/src/app/verify/page.tsx` | `/verify` | OTP/resend | E2E | T05 |
| Checkout page | `web/src/app/checkout/[orderId]/page.tsx` | `/checkout` | countdown/pay/cancel | E2E | T08 |
| Mock gateway | `web/src/app/mock-gateway/page.tsx` | `/mock-gateway` | outcomes | E2E | T09 |
| Tickets | `web/src/app/tickets/[orderId]/page.tsx` | `/tickets` | view token, QR | E2E | T10 |
| Staff pages | `web/src/app/staff/*` | login/scan/stats | auth/scan/stats | E2E | T13/T14 |
| UI primitives | `web/src/components/ui/` | — | button/input/card | unit | — |
| API client | `web/src/lib/api/` | — | typed fetch/schema | contract | T04 |
| Session/format | `web/src/lib/{session,format}.ts` | — | storage/format | unit | T01 |

## Cross-cutting

| Module | Path | Notes |
|---|---|---|
| Infra | `infra/` | compose, Caddy, env |
| CI | `.github/workflows/` | T01 |
| Load | `loadtest/` | k6 |
| Scripts | `scripts/` | db-check, backup, restore, smoke |
