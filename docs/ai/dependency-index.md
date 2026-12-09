# Dependency Index

> Phiên bản khóa khi T01; bảng dưới là mục đích, không phải version chính xác.

## Runtime Dependencies (BE)

| Package | Purpose | Notes |
|---|---|---|
| `tokio` | async runtime | multi-thread |
| `axum` 0.8 | HTTP | routes/extractors |
| `tower` / `tower-http` | middleware | timeout, body limit, trace, request id |
| `sqlx` | PostgreSQL | macros, migrate |
| `redis` | queue/OTP/rate limit | async multiplexed |
| `serde` / `serde_json` | JSON | |
| `tracing` / `tracing-subscriber` | logs | JSON |
| `lettre` | SMTP | async |
| `ed25519-dalek` | QR | sign/verify |
| `jsonwebtoken` | JWT | HS256 |
| `argon2` | password | staff |
| `thiserror` | errors | domain |
| `uuid` | IDs | v7 feature |
| `chrono` | time | serde/sqlx |
| `clap` | CLI | subcommands |
| `hmac` + `sha2` + `hex` + `subtle` | HMAC/hash | webhook/OTP |
| `base64` | QR | |
| `rand` / `getrandom` | OTP | CSPRNG |
| `metrics` + `metrics-exporter-prometheus` | metrics | `/metrics` |

## Runtime Dependencies (FE)

| Package | Purpose | Notes |
|---|---|---|
| `next` 16.x | framework | App Router |
| `react` / `react-dom` | UI | |
| `tailwindcss` | styling | |
| `typescript` | types | strict |
| `qrcode` or `qrcode.react` | render QR | dynamic import |
| `@zxing/browser` | scan QR | dynamic import |
| `zod` (optional) | client validation | only if needed; server authoritative |

## Dev Dependencies

| Package | Purpose | Notes |
|---|---|---|
| `vitest` | unit FE | |
| `@testing-library/react` | component tests | |
| `playwright` / `@playwright/test` | E2E | |
| `eslint` + config | lint | |
| `prettier` | format | |
| `openapi-typescript` | generate types | CI diff |
| `cargo-audit` | audit | CI |
| `cargo-sqlx` | prepare offline | CI/dev |
| `k6` | load | separate machine |

## Important Scripts

| Script | Command | Purpose |
|---|---|---|
| `make up` | `docker compose up --build -d` | start stack |
| `make migrate` | `server migrate` | schema |
| `make seed` | `server seed` | 50k tickets |
| `make test` | cargo + pnpm | tests |
| `make lint` | fmt/clippy/eslint/tsc | static checks |
| `make e2e` | Playwright | E2E |
| `make load S=onsale` | k6 | load |
| `pnpm openapi:types` | openapi-typescript | FE types |
| `cargo sqlx prepare` | prepare `.sqlx` | offline build |

## Version Policy

- `Cargo.lock` + `pnpm-lock.yaml` committed.
- New dependency requires reason in PR.
- Prefer crates/packages maintained and audited.
