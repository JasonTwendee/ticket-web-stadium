# Architecture Notes

Durable architecture facts and decisions.

## Decisions

| Date | Decision | Reason | Impact |
|---|---|---|---|
| 2026-12-08 | Modular monolith, 2 processes (`server`, `worker`) | Small team, one event | No microservices |
| 2026-12-08 | PostgreSQL is seat source of truth | No dual-write | Holds use row locks |
| 2026-12-08 | Every seat (incl. standing) is an `inventory` row | One anti-double-sell mechanism | 50k rows |
| 2026-12-08 | Outbox in PostgreSQL | No lost email | Worker retries |
| 2026-12-08 | JWT in headers, no cookies | No CSRF | FE sessionStorage |
| 2026-12-08 | Polling for queue | Simple, resilient | 5 s poll |
| proposed | UUIDv7 for new IDs | Sortable, index locality | Confirm T01 |
| proposed | OpenAPI is the contract; generate FE types | Avoid drift | CI diff check |
| proposed | Next.js feature-based modules | Navigation, separation | `src/features/*` |
| proposed | Redis Lua for queue/OTP/rate limit | Atomic, fewer RTTs | Script tests |
| 2026-12-08 | Apple-inspired + Vietnamese color override | Zone accents, tiles, typography | `web/src/app/globals.css` |
| 2026-12-09 | Midnight Sapphire + Champagne palette | Navy/sapphire/champagne/ivory, zone jewel accents; red only for error/destructive | `web/src/app/globals.css`, `DESIGN.md` |

## Boundaries

| Boundary | Rule | Notes |
|---|---|---|
| `domain` | No HTTP/Axum/tower/lettre/jsonwebtoken | Pure-ish domain + repo |
| `server` | No periodic jobs | Only request path + migrate/seed |
| `worker` | No public HTTP | Jobs only |
| `server`/`worker` | Depend on `domain` only | No reverse deps |
| `web` | No DB, no business rules | API only |
| Redis | Not seat truth | Queue/OTP/rate limit/cache |
| PostgreSQL | All state changes transactional | No network inside tx |
| Caddy | Only trusted `X-Real-IP` source | Do not trust client header |

## Integration Constraints

| Integration | Constraint | Notes |
|---|---|---|
| SMTP | Email only via outbox (except OTP) | No QR in email |
| Payment | Mock only; HMAC webhook | No real provider |
| Queue | Redis + Lua; poll | No WebSocket POC |
| QR | Ed25519, key id `T1` | No payload logging |
| OpenAPI | Protected; FE types generated | Breaking changes require FE PR |
| Migrations | Immutable after merge | New file per change |
| Docker | Non-root images | Build context repo root for API |
| Load test | Separate machine | Do not share CPU |

## Known Gaps

- Code implemented locally; load/NFR not measured.
- SQLx runtime queries instead of compile-time macros (temporary).
- CI GitHub Actions file exists; not run remotely.
- QR scanner `@zxing/browser`; UUIDv7; CSP inline; quota zero rows kept.
- Reclaim/amount-mismatch/rate-limit tests incomplete.
