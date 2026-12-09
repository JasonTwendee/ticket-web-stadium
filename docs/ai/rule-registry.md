# Rule Registry

Durable rules for this repository. `AGENTS.md` is the operational view; this file is the source.

## Protected Paths

- `db/migrations/**` — immutable after merge.
- `api-spec/openapi.yaml` — public contract.
- `infra/.env`, `infra/.env.*` — secrets.
- `AGENTS.md`, `docs/ai/**` — agent policy/index.
- `Cargo.lock`, `pnpm-lock.yaml`, `Makefile`, `.github/workflows/**` — build/CI contract.
- `ticketing-poc-docs/**` — read-only input spec.

## Generic Workflow Rules

- R-GEN-001: Route non-trivial tasks through `task-router` before execution.
- R-GEN-002: Default feature intake: `idsd-orchestrator` → `repo-phase-orchestrator` → native execution.
- R-GEN-003: Read `docs/ai/context-map.json` and relevant indexes before broad search.
- R-GEN-004: One task at a time from `docs/plan/`; do not skip phases while a gate is red.
- R-GEN-005: Update the tracker and `docs/codexminimal/current-work.json` after each task.
- R-GEN-006: Report partial verification honestly; never claim a check passed if it did not run.
- R-GEN-007: Do not modify `ticketing-poc-docs/` unless explicitly asked.
- R-GEN-008: Do not create new top-level directories or crates without approval.
- R-GEN-009: Keep documentation in Vietnamese; code identifiers/comments/commits in English.
- R-GEN-010: Prefer the smallest context budget and cheapest capable model.

## Rust Rules

- R-RS-001: Dependency direction `server → domain`, `worker → domain`; `domain` must not depend on Axum/tower/lettre/jsonwebtoken.
- R-RS-002: Domain errors use `thiserror`; HTTP mapping uses `AppError`.
- R-RS-003: No `unwrap`/`expect`/`panic!` in handlers, services, repos; clippy denies at crate level.
- R-RS-004: State changes (seat/order/ticket/quota) happen in one transaction.
- R-RS-005: No network I/O (email/Redis/HTTP) inside an open transaction.
- R-RS-006: Keep SQL parameterized in `domain::repo`; current implementation uses runtime `query_as`/`query_scalar` (decision D-16). Migrate to `query!` + `.sqlx` when CI DB is stable.
- R-RS-007: Money is `i64` VND; server computes totals; never trust client price.
- R-RS-008: Time is `TIMESTAMPTZ` UTC; display `Asia/Ho_Chi_Minh`; expiry uses DB clock.
- R-RS-009: New IDs UUIDv7 (proposed; confirm T01).
- R-RS-010: Background jobs are idempotent and safe with multiple workers (`SKIP LOCKED`/Lua).
- R-RS-011: Concurrency tests use real PostgreSQL/Redis, not mocks.
- R-RS-012: Do not log OTP, tokens, passwords, QR payloads, raw email/phone.
- R-RS-013: Do not edit merged migrations; add a new migration.
- R-RS-014: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` must pass.
- R-RS-015: `cargo audit` high/critical blocks merge.

## Next.js Rules

- R-NEXT-001: App Router only; Server Component by default; `"use client"` only at interactive leaves.
- R-NEXT-002: TypeScript strict; no `any`; API types generated from `api-spec/openapi.yaml`.
- R-NEXT-003: All API calls go through `src/lib/api/client.ts`.
- R-NEXT-004: Feature-based layout; no cross-feature imports; share via `components/ui`/`lib`.
- R-NEXT-005: No business rules in components; server is authoritative.
- R-NEXT-006: Session/token rules per `docs/system/06-frontend-nextjs.md`; view/pay token in hash then stripped.
- R-NEXT-007: Mobile-first 360 px; touch targets ≥44 px; keyboard accessible; WCAG AA contrast.
- R-NEXT-008: Vietnamese UI; `vi-VN` money; `Asia/Ho_Chi_Minh` time.
- R-NEXT-009: No secrets in `NEXT_PUBLIC_*`; no token/OTP/QR logging.
- R-NEXT-010: pnpm only; `pnpm-lock.yaml` committed; no `node_modules`/`.next` commits.
- R-NEXT-011: Every screen has loading, error, empty states.
- R-NEXT-012: `pnpm lint`, `pnpm tsc --noEmit`, `pnpm test`, `pnpm build` must pass.
- R-NEXT-013: Seat map must use canvas/virtualization, not 10k DOM nodes.
- R-NEXT-014: QR scanner is dynamically imported only on `/staff/scan`.
- R-NEXT-015: Follow `DESIGN.md` structure + Midnight Sapphire override: action `#1E3A5F`, champagne `#D4AF37`, ivory `#F7F3EA`, navy `#0B1B2B`; zone accents A–D/VIP/GA only; functional red `#B3261E` only for error/destructive states.
- R-NEXT-016: No decorative gradients inside cards/buttons; hero image overlay gradient is allowed for text contrast. No shadows on cards/buttons/text; product/ticket artifact may use the single documented product shadow.
- R-NEXT-017: Body copy 17px/400/1.47; display 600 with tight tracking; CTA pill; card 18px; utility 8px; pearl 11px.
- R-NEXT-018: Respect 44px targets, visible focus, reduced motion, and mobile 375/390/419 breakpoints.
- R-NEXT-019: Only use images with a recorded license/credit in `CREDITS.md`; never present stock/Wikimedia images as official event assets.

## Testing Rules

- R-TEST-001: Every acceptance criterion has a test or a documented manual verification.
- R-TEST-002: Run targeted tests first; then `make lint test`.
- R-TEST-003: Run I1–I5 after every concurrency test and load scenario.
- R-TEST-004: `409 SOLD_OUT`/`SEAT_UNAVAILABLE` are valid outcomes, not failures.
- R-TEST-005: Do not weaken/delete/skip tests to pass CI.
- R-TEST-006: E2E runs on compose; load runs from a separate machine.
- R-TEST-007: Flaky tests must be fixed, not ignored.

## Safety Rules

- R-SAFE-001: Never commit `.env` or secrets.
- R-SAFE-002: Do not deploy or rotate production secrets without explicit request.
- R-SAFE-003: Do not integrate a real payment provider in POC.
- R-SAFE-004: Do not use real customer data.
- R-SAFE-005: `LOADTEST_MODE` must be rejected in production / non-Mailpit SMTP.
- R-SAFE-006: Protected-file edits require explicit approval.

## Documentation Rules

- R-DOC-001: `docs/system/` is the consolidated system truth; `ticketing-poc-docs/` is the source spec.
- R-DOC-002: When docs conflict, priority: migrations > OpenAPI > `07-runtime-flows` > `02-domain-model` > other system docs > input spec.
- R-DOC-003: Record new contradictions in `docs/system/12-traceability.md`.
- R-DOC-004: Update `docs/ai/*-index.md` when files/routes/entities/tests change.
- R-DOC-005: Keep the implementation plan and tracker aligned with reality.

## Active Profile

See `docs/ai/stack-profile.md`.

## Promoted Feedback Rules

<!-- CODEXMINIMAL:PROMOTED_FEEDBACK_RULES START -->
- 2026-12-08: User requested system documentation + detailed implementation plan at repo root; BE standardized to Rust profile; FE standardized to Next.js (clarified from "nestjs").
- 2026-12-08: Keep `ticketing-poc-docs/` as read-only input; do not rewrite the original spec.
- 2026-12-08: Customer-facing copy must read like a normal ticketing site. Do not surface POC/demo, database, webhook, QR-signing or other implementation internals in the buying flow; keep technical detail in staff/admin docs or screens.
- 2026-12-08: Product model is one Mỹ Đình tenant with many events. Staff create/publish events; public pages list only `published` events; each event keeps its own zones and inventory.
- 2026-12-09: UI palette moved from festive red to Midnight Sapphire + Champagne; red is reserved for error/destructive states only.
<!-- CODEXMINIMAL:PROMOTED_FEEDBACK_RULES END -->

## User Overrides

- FE profile = Next.js App Router, not NestJS.
- Documentation root = repository root `docs/`.
