# Route Index

> API base `/api/v1`. Trạng thái: **implemented**; contract OpenAPI vẫn còn thiếu response lỗi chi tiết.

## Backend API

| Method | Path | Owner | Entry Point | Auth | Input | Output | Notes |
|---|---|---|---|---|---|---|---|
| POST | `/queue/join` | `routes/queue.rs` | T11 | — | `{event_id,sid?}` | `{sid}` | Lua |
| GET | `/queue/status` | `routes/queue.rs` | T11 | — | `event_id,sid` | `QueueStatus` | 404 → join lại |
| POST | `/auth/otp` | `routes/auth.rs` | T05 | adm | `{email}` | 202 | Rate limit |
| POST | `/auth/verify` | `routes/auth.rs` | T05 | adm | `{email,code}` | `{token,expires_at}` | 5 sai hủy |
| GET | `/events/{id}` | `routes/events.rs` | T04 | — | — | `Event` | `server_time` |
| GET | `/zones/{id}/seats` | `routes/zones.rs` | T06 | adm | — | `SeatMap` | Cache 2 s |
| POST | `/orders` | `routes/orders.rs` | T07 | adm+buyer | `CreateOrder` + `Idempotency-Key` | `Order` | 201/200 |
| GET | `/orders/{id}` | `routes/orders.rs` | T07 | buyer | — | `Order` | 404 sai chủ |
| POST | `/orders/{id}/cancel` | `routes/orders.rs` | T07/T08 | buyer | — | `Order` | 409 nếu không pending |
| POST | `/orders/{id}/pay` | `routes/payments.rs` | T09 | buyer | — | `{redirect_url}` | pay token |
| GET | `/orders/{id}/tickets` | `routes/tickets.rs` | T10 | view/buyer | — | `Ticket[]` | QR null trước reveal |
| POST | `/mock-gateway/complete` | `routes/mock_gateway.rs` | T09 | pay token | `{pay_token,outcome,delay_seconds?}` | 202 | Mock only |
| POST | `/payments/webhook` | `routes/payments.rs` | T09 | HMAC | `{provider_txn_id,order_id,amount,status}` | 200 | Idempotent |
| POST | `/staff/login` | `routes/staff.rs` | T13 | — | `{username,password}` | `{token,role}` | 5/phút/IP |
| POST | `/checkin` | `routes/staff.rs` | T13 | staff | `{qr,gate,device_id}` | `{result,...}` | 200 cả reject |
| GET | `/admin/stats` | `routes/staff.rs` | T14 | staff admin | — | stats | gate 403 |
| GET | `/healthz` | `routes/health.rs` | T01 | — | — | 200 | Not public |
| GET | `/readyz` | `routes/health.rs` | T01 | — | — | 200/503 | DB+Redis |
| GET | `/metrics` | `http/metrics.rs` | T16 | — | — | Prometheus | Internal |
| POST | `/dev/admission` | `routes/dev.rs` | T05 | — | `{event_id,sid?}` | adm token | Dev only; xóa T11 |

## Frontend routes

| Route | File | Rendering | Auth | Data | Notes |
|---|---|---|---|---|---|
| `/` | `app/page.tsx` | Server, revalidate 5 | — | event | T04 |
| `/queue` | `app/queue/page.tsx` | Client | — | queue | T11 |
| `/verify` | `app/verify/page.tsx` | Client | adm | OTP | T05 |
| `/seats` | `app/seats/page.tsx` | Client | adm | event | T06 |
| `/seats/[zoneId]` | `app/seats/[zoneId]/page.tsx` | Client | adm | seat map | T06 |
| `/checkout/[orderId]` | `app/checkout/[orderId]/page.tsx` | Client | buyer | order | T08 |
| `/mock-gateway` | `app/mock-gateway/page.tsx` | Client | pay (hash) | — | T09 |
| `/tickets/[orderId]` | `app/tickets/[orderId]/page.tsx` | Client | view/buyer | tickets | T10 |
| `/staff/login` | `app/staff/login/page.tsx` | Client | — | login | T13 |
| `/staff/scan` | `app/staff/scan/page.tsx` | Client | staff | checkin | T13 |
| `/staff/stats` | `app/staff/stats/page.tsx` | Client | staff admin | stats | T14 |

## Contract

- Source: `api-spec/openapi.yaml`.
- FE types: `web/src/lib/api/schema.d.ts` (generated; do not edit).
- Error codes: `docs/system/04-api-contracts.md`.
- If route changes: update OpenAPI, this index, `docs/system/04-api-contracts.md`, tests.
