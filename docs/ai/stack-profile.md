# Stack Profile

Source of truth for stack-specific assumptions used by CodexMinimal in this repository.

## Active Profiles

| Layer | Profile | Status |
|---|---|---|
| Backend (`api/`) | `rust` | ✅ Active (user-selected + repo evidence) |
| Frontend (`web/`) | `nextjs` | ✅ Active (custom profile; no bundled Next.js skill) |

## Generic-First Rule

- Detection evidence is not profile activation.
- Rust is active because the user explicitly selected it and the target repo is a Cargo workspace.
- `nextjs` is a **repository-defined profile**; no bundled `nextjs-*` skill exists. Use generic workflow skills plus the rules in this file.
- `nestjs` is not applicable: there is no NestJS code in this repository.

## Detection Evidence

| Evidence | Path |
|---|---|
| Cargo workspace | `api/Cargo.toml`, `api/crates/*` |
| Axum 0.8 + SQLx + Tokio | `api/Cargo.toml` |
| Next.js 16 App Router | `web/package.json`, `web/next.config.ts` |
| TypeScript strict + pnpm | `web/tsconfig.json`, `web/pnpm-lock.yaml` |
| PostgreSQL 17 + Redis 7 | `infra/docker-compose.yml` |
| OpenAPI 3.1 contract | `api-spec/openapi.yaml` |

Manifests exist and the project builds locally. Re-check profile evidence after major dependency changes.

## Detected But Generic

| Framework/tool | Note |
|---|---|
| Next.js | Custom `nextjs` profile defined here; use generic workflow skills. |
| Docker Compose / Caddy | Infra only; no profile skill. |
| k6 | Load testing only; no profile skill. |
| Mailpit | Dev email only. |

## Allowed Profile Skills

### Rust backend
- `rust-tdd-builder` — behavior-first implementation.
- `rust-code-reviewer` — findings-only review before large changes.
- `rust-refactor-guardian` — moves/renames/visibility changes.
- `rust-bug-fixer` — reproduce, root cause, smallest fix.

### Frontend
- No bundled Next.js profile skill.
- Use `task-router` + native execution; optionally `ui-ux-pro-max` or `ui-styling` for visual work only.
- Do not use `nestjs-*` skills for this repo.

### Generic
- `project-init`, `project-indexer`, `repo-phase-orchestrator`, `idsd-orchestrator`, `task-router`.

## Profile-Specific Rules

### Rust
- One-way deps: `server → domain`, `worker → domain`; `domain` stays HTTP-free.
- `thiserror` in domain; `AppError` at HTTP boundary.
- No `unwrap`/`expect`/`panic!` in request path; clippy denies.
- SQLx macros + `.sqlx`; `SQLX_OFFLINE=true` builds.
- Transactions own state changes; no network I/O inside.
- Money `i64` VND; time `TIMESTAMPTZ` UTC; DB clock for expiry.
- New IDs UUIDv7 (proposed; confirm in T01).
- Jobs idempotent; `SKIP LOCKED`/Lua; safe with 2 workers.
- Concurrency tests use real PostgreSQL/Redis.

### Next.js
- App Router; Server Components default; `"use client"` at leaves.
- TypeScript strict; no `any`; generated OpenAPI types.
- `src/app` routes; `src/features/<domain>` logic; `src/components/ui` primitives; `src/lib` API/session/format.
- No business rules in components; server authoritative.
- Tokens per `docs/system/06-frontend-nextjs.md`; view/pay token in hash then stripped.
- Mobile-first 360 px; 44 px targets; keyboard; contrast.
- Vietnamese UI; `vi-VN` money; `Asia/Ho_Chi_Minh` time.
- No secrets in `NEXT_PUBLIC_*`; no token logging.
- pnpm only; lockfile committed.
- Follow `DESIGN.md` structure + Midnight Sapphire override: navy/sapphire/champagne/ivory palette, Inter/Inter Tight, product-only shadow; functional red only for errors.

## Overrides

- User explicitly chose **Next.js App Router**, not NestJS (2026-12-08).
- User chose repository documentation at root (`docs/system`, `docs/plan`, `docs/ai`), keeping `ticketing-poc-docs/` as read-only input.
- Profile activation does not authorize skipping the task-router or protected-file checks.
