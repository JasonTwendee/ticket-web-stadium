# Phase plan — POC bán vé online

- Ngày: 2026-12-08
- Topic: `ticketing-poc`
- Trạng thái: P0–P3 executed locally; P4/P5 pending
- Spec nguồn: `ticketing-poc-docs/`
- System docs: `docs/system/`
- Detailed plan: `docs/plan/`

## 1. Intent summary

Xây POC bán vé 1 sự kiện, 50.000 vé, backend Rust (Axum/SQLx/Redis), frontend Next.js 16 App Router. Bất biến: **không bán trùng ghế**. NFR: 10k queue, 100 orders/s p95 <500ms, 5xx <0.5%, release <30s, check-in p95 <500ms.

## 2. Current state

| Item | State |
|---|---|
| Code | ✅ P0–P3 implemented locally |
| Git | ✅ initialized; no commit yet |
| Spec | ✅ |
| System docs | ✅ |
| Plan | ✅ |
| Tracker | ✅ |
| CI/runtime | ⚠️ CI file; local stack + Docker full stack verified |
| k6 | ⚠️ scripts only, not run |

## 3. Gate evidence status

IDSD quality-gate artifacts were **not generated** for this planning pass. The plan is derived from the approved spec, system docs, and a consistency review. Before P0 execution, the human owner should confirm:
- scope (1 event, mock payment, online check-in);
- stack (Rust + Next.js 16);
- CI provider;
- reviewer for T07/T09.

Residual risk: untested assumptions (UUIDv7, QR scanner, CSP) are recorded in `docs/plan/09-decisions-and-risks.md`.

## 4. Phase map

| Phase | Week | Tasks | Exit gate |
|---|---|---|---|
| P0 Foundation | 1 | T01–T04 | Stack up, seed 50k, event page, CI |
| P1 Holds | 2 | T05–T08 | IT-01..06, T07 review |
| P2 Payment & tickets | 3 | T09–T10 | IT-07..11, T09 review, email |
| P3 Queue/checkin/stats/E2E | 4 | T11–T15 | IT-12..16, E2E |
| P4 Load | 5 | T16–T17 | 5 k6 scenarios, report, I1–I5 |
| P5 Demo | 6 | T18 | Security checklist, restore, demo |

## 5. Execution cards

### P0 — Foundation

**Goal:** repo runs with one command; DB/seed correct; API foundation; event page.

**Tasks:** T01.0–T01.8, T02.1–T02.4, T03.1–T03.7, T04.1–T04.6.

**Key files:**
- `api/Cargo.toml`, `api/crates/{domain,server,worker}/`
- `web/` scaffold, `web/src/app/page.tsx`
- `db/migrations/0001_init.sql`, `api-spec/openapi.yaml`, `infra/`
- `Makefile`, `.github/workflows/ci.yml`, `scripts/smoke.sh`

**Steps:**
1. `git init`; promote spec assets (T01.0).
2. Scaffold Rust workspace; health endpoints (T01.1).
3. Scaffold Next.js; types generation (T01.2/T01.6).
4. Dockerfiles, compose, Caddy, Makefile, env (T01.3).
5. CI (T01.4).
6. Migration + seed + checks (T02).
7. Config/AppError/middleware/JWT/ready (T03).
8. Event API + page (T04).

**Verification:**
```bash
make up
make migrate
make seed
make lint test
curl -k https://localhost/
docker compose -f infra/docker-compose.yml ps
psql "$DATABASE_URL" -c "select count(*) from inventory;"   # 50000
```

**Exit criteria:**
- 7 services healthy; `https://localhost` 200.
- 50,000 inventory; seed rerunnable.
- CI green.
- Event page shows zones/prices/available.
- `/healthz`, `/readyz` correct; not public.

**Stop conditions:**
- secret/config validation cannot run;
- Docker build fails on SQLx offline;
- Next 16 CSP blocks app and no fallback;
- protected file change needed without approval.

**Handoff:** record CI provider, UUID policy, edition, and any deviations in tracker.

---

### P1 — Holds

**Goal:** OTP, seat map, hold transaction, expiry worker, checkout countdown.

**Tasks:** T05.1–T05.7, T06.B1–T06.B4 (BE), T06.1–T06.8 (FE), T07.1–T07.9, T08.1–T08.6.

**Key files:**
- `domain/src/rules/{otp,hold,release}.rs`
- `domain/src/repo/pg/{orders,inventory}.rs`
- `domain/src/repo/redis/otp.rs`
- `server/src/routes/{auth,orders}.rs`
- `worker/src/jobs/expiry.rs`
- `web/src/features/{verify,seats,checkout}/`

**Verification:**
```bash
cargo test -p server --test holds
cargo test -p server --test idempotency
cargo test -p server --test expiry
cargo test -p server --test otp
pnpm --dir web test
```

**Exit criteria:**
- IT-01..IT-05 green; IT-06 green; IT-16 expiry part.
- 1,000 concurrent holds → 1 success.
- Quota never >4.
- Countdown ignores client clock.
- T07 reviewed APPROVE.

**Stop conditions:**
- lock order causes deadlock outside retry budget;
- quota race cannot be proven;
- seat map 10k not usable;
- reviewer unavailable.

---

### P2 — Payment & tickets

**Goal:** mock gateway, webhook, fulfil/reclaim, ticket/QR/email.

**Tasks:** T09.1–T09.8, T10.1–T10.7.

**Key files:**
- `server/src/routes/{payments,mock_gateway}.rs`
- `server/src/http/webhook_signature.rs` or `auth/hmac.rs`
- `domain/src/rules/{payment,qr}.rs`
- `domain/src/repo/pg/{payments,tickets,outbox}.rs`
- `worker/src/jobs/outbox.rs`, `worker/src/email.rs`
- `web/src/features/{mock-gateway,tickets}/`

**Exit criteria:**
- IT-07..IT-11 green.
- Duplicate webhook → 1 payment, 1 ticket set, 1 outbox.
- Amount mismatch → needs_refund + release.
- Late payment → paid or needs_refund.
- Email in Mailpit with view link; no QR in email.
- QR null before reveal.
- T09 reviewed APPROVE.

**Stop conditions:**
- webhook signature handling reads parsed body (must use raw);
- FULFIL count mismatch;
- reclaim double-decrements quota;
- email contains token in logs.

---

### P3 — Queue, check-in, stats, E2E

**Goal:** full demo flow; queue; rate limit; staff; E2E.

**Tasks:** T11.1–T11.7, T12.1–T12.5, T13.1–T13.6, T14.1–T14.4, T15.1–T15.5.

**Exit criteria:**
- IT-12..IT-16 green.
- Queue reload keeps position; active cap respected.
- Rate limit table enforced; 429 + Retry-After.
- Check-in accepted once; second rejected with first scan.
- Stats match SQL; gate 403.
- E2E-01..07 green.
- Dev admission route removed.

**Stop conditions:**
- Redis Lua scripts not atomic under load;
- camera requires HTTP;
- E2E flaky >2 retries;
- stats wrong.

---

### P4 — Load

**Goal:** measure NFR on target hardware; optimize only with evidence.

**Tasks:** T16.1–T16.6, T17.1–T17.5.

**Exit criteria:**
- 5 k6 scenarios run.
- `loadtest/REPORT.md` with p50/p95/p99, errors, CPU/RAM, I1–I5.
- NFR pass or explicitly documented failure + proposal.
- No schema change without review.

**Stop conditions:**
- not on target hardware → do not claim NFR;
- invariants fail → stop selling, investigate;
- optimization requires protected migration → approval.

---

### P5 — Demo

**Goal:** secure, recoverable, demonstrable.

**Tasks:** T18.1–T18.6, OPS-01..06.

**Exit criteria:**
- Security checklist complete.
- Backup/restore tested.
- Demo dry run twice.
- README ops + load report.
- No dev/debug routes.
- BTC sign-off.

## 6. Global verification

```bash
make lint
make test
make e2e
make load S=onsale
# invariants
psql "$DATABASE_URL" -f scripts/db-check.sql
```

## 7. QA / review gates

| Phase | QA verdict | Review verdict |
|---|---|---|
| P0 | AC coverage + smoke | optional |
| P1 | IT-01..06 | **required** T07 |
| P2 | IT-07..11 | **required** T09 |
| P3 | IT-12..16 + E2E | required for checkin/queue |
| P4 | load report | required |
| P5 | security/backup | required |

Verdicts: QA PASS/FAIL/BLOCKED; review APPROVE/REQUEST CHANGES/BLOCKED. Do not advance on FAIL/BLOCKED.

## 8. Protected/risk boundaries

- `db/migrations/**`, `api-spec/openapi.yaml`, `infra/.env*`, `AGENTS.md`, `docs/ai/**`, lockfiles, CI.
- No schema-breaking change without approval.
- No real payment/email/customer data.
- No deploy without checklist.

## 9. Handoff

Execute **P0 only** first. Read `docs/plan/01-foundation.md`, `AGENTS.md`, `docs/ai/context-map.json`. After P0, update tracker/current-work and stop for review.
