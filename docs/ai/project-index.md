# Project Index

## Purpose

High-level AI-readable map of the ticketing POC repository.

## Project Facts

- Package manager: `cargo` (BE) + `pnpm` (FE)
- Framework: Axum 0.8 (BE), Next.js 16 App Router (FE)
- Detected stack: Rust, TypeScript, PostgreSQL 17, Redis 7, Caddy, k6
- Active profile: `rust` (BE) + `nextjs` (FE custom) — manifests exist
- Main app entry: `api/crates/server/src/main.rs`, `web/src/app/page.tsx`
- Test command: `make test` → `cargo test` + `pnpm test`
- Lint command: `make lint` → `cargo fmt --check` + `cargo clippy -D warnings` + `pnpm lint` + `tsc --noEmit`
- Build command: `cargo build --release`, `pnpm build`
- Typecheck command: `cargo check`, `pnpm tsc --noEmit`
- Smoke command: `make up` + `scripts/smoke.sh`
- Current state: **implemented locally** (P0–P3); P4 load/P5 demo pending

## Key Areas

| Area | Path | Responsibility |
|---|---|---|
| Design system | `DESIGN.md` | Apple-inspired tokens, typography, components |
| Agent policy | `AGENTS.md`, `docs/ai/` | Routing, rules, profile, indexes |
| System docs | `docs/system/` | As-designed system truth |
| Plan | `docs/plan/` | Detailed implementation plan |
| Phase state | `docs/codexminimal/` | Plan, tracker, runtime state |
| Input spec | `ticketing-poc-docs/` | Original spec (read-only) |
| API entry | `api/crates/server/src/` | Routes, middleware, JWT, commands |
| Domain | `api/crates/domain/src/` | Models, rules, PG/Redis repos |
| Worker | `api/crates/worker/src/` | Expiry, outbox, queue admit |
| Migrations | `db/migrations/` | Schema |
| Contract | `api-spec/openapi.yaml` | API contract |
| Web routes | `web/src/app/` | Next.js pages |
| Web features | `web/src/features/` | Screen logic |
| Web lib | `web/src/lib/` | API client, session, format |
| Infra | `infra/` | Compose, Caddy, env |
| Load test | `loadtest/` | k6 scripts, report |

## Main Workflows

| Workflow | Entry Files | Notes |
|---|---|---|
| Purchase | `docs/system/07-runtime-flows.md` §D–H | Queue → OTP → seats → hold → pay → tickets |
| Expiry | `docs/system/07-runtime-flows.md` §E | Worker every 10 s |
| Webhook | `docs/system/07-runtime-flows.md` §F–H | HMAC, fulfil, reclaim |
| Check-in | `docs/system/07-runtime-flows.md` §I | Atomic `valid → used` |
| Queue | `docs/system/07-runtime-flows.md` §A | Redis Lua, admit 1 s |
| Outbox | `docs/system/07-runtime-flows.md` §J | Every 2 s |

## Lookup Strategy

1. Read `docs/ai/context-map.json`.
2. Read this file.
3. Read relevant `docs/ai/*-index.md`.
4. Read `docs/system/` topic file.
5. Read `docs/plan/` task file.
6. Search exact indexed files.
7. Search same folder.
8. Search whole repository last.

## Status Notes

- Source paths exist and were verified locally.
- Load/NFR/CI-remote/demo are not verified; see tracker.
