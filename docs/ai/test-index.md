# Test Index

> Trạng thái: **implemented** cho unit/integration/E2E; k6 scripts có nhưng chưa chạy.

## Unit Tests

| Source | Test | Notes |
|---|---|---|
| `domain/src/rules/qr.rs` | sign/verify, tamper | UT-01/02 |
| `domain/src/rules/util.rs` | email normalize, phone, request hash | UT-05/07 |
| `domain/src/rules/hmac.rs` | valid/invalid/stale webhook signature | UT-03 |
| `domain/src/rules/otp.rs` | 6 digits, hash verify | UT-15 |
| `server/src/auth/password.rs` | argon2 hash/verify | password |
| `web/src/lib/format.test.ts` | money, countdown, seconds | UT-08/09 |
| `web/src/lib/session.test.ts` | session read/write/clear | session |

## Integration Tests

| File | Cases | Invariants |
|---|---|---|
| `api/crates/server/tests/core.rs` | 12 cases: one-seat race (50), quota/idempotency, webhook duplicate, amount mismatch pending/paid, late reclaim OK/fail, check-in atomic, expiry, rate limit, queue ghost, OTP atomic | I1–I5 via `scripts/db-check.sh` (run separately) |

## E2E Tests

| Feature | File | Cases |
|---|---|---|
| Purchase → QR → scan → stats | `web/e2e/purchase.spec.ts` | queue, OTP, seat, hold, mock pay, ticket QR, scan twice, stats |

## Load Tests

| File | Scenario | Status |
|---|---|---|
| `loadtest/hot_seat.js` | 1 seat, 1.000 VU | script only |
| `loadtest/queue.js` | 10.000 VU poll | script only |
| `loadtest/onsale.js` | ramp 100 orders/s | script only |
| `loadtest/checkin.js` | 20 rps | script only |
| `loadtest/REPORT.md` | report | placeholder, not run |

## Commands

```bash
make test
cd api && cargo test
cd web && pnpm test
cd web && pnpm e2e
cd loadtest && k6 run onsale.js
scripts/db-check.sh
```

## Notes

- Concurrency tests use real PostgreSQL + Redis.
- Always run I1–I5 after concurrency/load.
- `409` is a valid outcome.
- Reclaim/amount-mismatch/rate-limit integration tests are still missing.
