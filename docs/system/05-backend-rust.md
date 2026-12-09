# 05. Backend Rust

## Workspace

```text
api/
  Cargo.toml                 # workspace, resolver = "2"
  rust-toolchain.toml        # pin stable channel
  .sqlx/                     # metadata cho SQLX_OFFLINE
  crates/
    domain/                  # model + rules + repo (PG/Redis) + QR
    server/                  # Axum, JWT, AppError, migrate/seed
    worker/                  # expiry, outbox, queue admit
```

- Edition: chọn khi T01 (đề xuất 2021 để ổn định; nâng 2024 khi cả đội thống nhất).
- `Cargo.lock` commit. Thêm crate phải ghi lý do trong PR.
- `server` và `worker` chỉ phụ thuộc `domain`; không phụ thuộc nhau.
- Không tạo crate thứ tư nếu chưa được duyệt.

### Crate bắt buộc

| Crate | Dùng cho |
|---|---|
| `tokio` | runtime, signal, interval |
| `axum` 0.8 | router, extractor |
| `tower` / `tower-http` | middleware: timeout, body limit, request id, trace, catch panic |
| `sqlx` | PostgreSQL, migrate, macro |
| `redis` | queue, OTP, rate limit, cache |
| `serde` / `serde_json` | JSON |
| `tracing` / `tracing-subscriber` | log JSON |
| `lettre` | SMTP |
| `ed25519-dalek` | ký/verify QR |
| `qrcode` + `image` | render QR PNG inline cho email vé |
| `jsonwebtoken` | JWT HS256 |
| `argon2` | hash mật khẩu staff |
| `thiserror` | lỗi domain |
| `uuid` (v7) | ID |
| `chrono` | thời gian |
| `clap` | subcommand `serve/migrate/seed` |
| `hmac` + `sha2` + `hex` + `subtle` | webhook, OTP hash, request hash, constant-time |
| `base64` | QR payload |
| `rand` / `getrandom` | OTP, jitter |
| `metrics` + `metrics-exporter-prometheus` | `/metrics` (thêm vì NFR/ops yêu cầu) |

Không dùng `anyhow` trong handler; chỉ dùng ở `main`/startup nếu cần. Không dùng `unwrap`/`expect` ngoài test.

## Phân lớp

```mermaid
flowchart TB
  H[HTTP handler] --> V[Validate DTO]
  V --> R[domain::repo hoặc domain::rules]
  R --> T[(transaction)]
  T --> DB[(PostgreSQL)]
  H --> C[Redis repo]
  W[worker job] --> R
```

| Lớp | Trách nhiệm | Không làm |
|---|---|---|
| Route/handler | Parse, auth, validate hình thức, gọi repo/service, map response | Không tự viết SQL phức tạp, không mở transaction rải rác |
| DTO | Shape request/response, serde | Không chứa luật nghiệp vụ |
| `domain::rules` | Luật thuần: quota, hold, payment, QR | Không I/O |
| `domain::repo` | SQLx/Redis, transaction, locking | Không HTTP, không email |
| `domain::model` | Kiểu dữ liệu, enum trạng thái | Không phụ thuộc axum |

## Module đề xuất

```text
crates/domain/src/
  lib.rs
  error.rs
  model/{event,zone,inventory,order,payment,ticket,staff,outbox}.rs
  rules/{hold,quota,payment,qr}.rs
  repo/
    pg/{events,zones,inventory,orders,payments,tickets,outbox,staff,stats}.rs
    redis/{queue,otp,rate_limit,seat_cache}.rs
  time.rs
  money.rs

crates/server/src/
  main.rs
  cli.rs
  app.rs
  state.rs
  config.rs
  error.rs
  auth/{jwt,extractors,password}.rs
  http/{request_id,timeout,body_limit,metrics}.rs
  routes/{health,queue,auth,events,zones,orders,payments,mock_gateway,tickets,staff,checkin,admin}.rs
  commands/{migrate,seed}.rs

crates/worker/src/
  main.rs
  config.rs
  jobs/{expiry,outbox,queue_admit}.rs
  email.rs
```

## Vòng đời request

```mermaid
sequenceDiagram
  participant C as Client
  participant M as Middleware
  participant H as Handler
  participant R as Repo
  participant DB as PostgreSQL
  C->>M: HTTP + token
  M->>M: request id, timeout, body limit, trace
  M->>H: request
  H->>H: auth + validate
  H->>R: gọi hàm nghiệp vụ
  R->>DB: BEGIN ... COMMIT
  R-->>H: kết quả/lỗi domain
  H-->>C: JSON + mã lỗi
```

Thứ tự middleware đề xuất (ngoài cùng → trong):
1. `CatchPanicLayer` (trả 500 generic, log).
2. `SetRequestIdLayer` + `PropagateRequestIdLayer`.
3. `TraceLayer` (span có method/path/status/latency).
4. `RequestBodyLimitLayer` 64 KB.
5. `TimeoutLayer` 10 s.
6. Router.

Không bật CORS: FE gọi same-origin qua Caddy. Nếu cần dev cross-origin, thêm cấu hình riêng, không mở `*`.

## Lỗi

```rust
#[derive(Debug, thiserror::Error)]
pub enum DomainError {
    #[error("not found")] NotFound,
    #[error("seat unavailable")] SeatUnavailable(Vec<i64>),
    #[error("sold out")] SoldOut,
    #[error("quota exceeded")] QuotaExceeded,
    #[error("order not pending")] OrderNotPending,
    #[error("idempotency mismatch")] IdempotencyMismatch,
    #[error("otp invalid")] OtpInvalid,
    #[error("sale not open")] SaleNotOpen,
    #[error("database error")] Db(#[from] sqlx::Error),
}
```

`server::error::AppError` map sang HTTP:
- `VALIDATION` 400, `UNAUTHORIZED` 401, `NOT_ADMITTED` 403, `SALE_NOT_OPEN` 403, `NOT_FOUND` 404,
- `SEAT_UNAVAILABLE`/`SOLD_OUT`/`QUOTA_EXCEEDED`/`ORDER_NOT_PENDING` 409, `IDEMPOTENCY_MISMATCH` 422,
- `OTP_INVALID` 400, `RATE_LIMITED` 429 + `Retry-After`, `SERVICE_UNAVAILABLE` 503.

Quy tắc:
- Lỗi nội bộ log kèm `request_id`, trả message generic; không lộ SQL/stack.
- Không map mọi lỗi DB thành 500 nếu là lỗi nghiệp vụ đã biết.
- `NotFound` cho sai chủ đơn (chống enumeration).
- Không dùng `panic!` cho lỗi dự kiến.

## Cấu hình

Đọc từ env, validate fail-fast. Nguồn mẫu: `infra/.env.example`.

| Nhóm | Biến |
|---|---|
| App | `APP_ENV`, `SITE_ADDRESS`, `PUBLIC_URL`, `EVENT_ID`, `PORT` |
| DB | `DATABASE_URL`, `DB_MAX_CONNECTIONS` |
| Redis | `REDIS_URL` |
| Secret | `JWT_SECRET`, `WEBHOOK_SECRET`, `OTP_SECRET`, `QR_SIGNING_KEY` |
| Nghiệp vụ | `HOLD_TTL_SECONDS`, `MAX_TICKETS_PER_EMAIL`, `QUEUE_ADMIT_PER_SECOND`, `QUEUE_MAX_ACTIVE` |
| Payment | `PAYMENT_PROVIDER`, `LOADTEST_MODE` |
| SMTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_TLS`, `MAIL_FROM`, `ADMIN_EMAIL` |
| Seed | `SEED_ADMIN_PASSWORD`, `SEED_GATE_PASSWORD` |
| Đề xuất bổ sung | `RUST_LOG`, `REQUEST_TIMEOUT_SECONDS`, `BODY_LIMIT_BYTES`, `OTP_TTL_SECONDS`, `OTP_RESEND_SECONDS`, `BUYER_TOKEN_TTL_SECONDS`, `ADMISSION_TOKEN_TTL_SECONDS`, `STAFF_TOKEN_TTL_SECONDS`, `VIEW_TOKEN_DAYS`, `WEBHOOK_MAX_SKEW_SECONDS`, `METRICS_ADDR` |

Validate:
- Secret rỗng, `change-me`, hoặc < 32 ký tự khi `APP_ENV != dev` → từ chối khởi động.
- `QR_SIGNING_KEY` base64 đúng 32 byte.
- `MAX_TICKETS_PER_EMAIL` 1..=4; `HOLD_TTL_SECONDS` 60..=3600.
- `LOADTEST_MODE=true` chỉ khi `APP_ENV != production` **và** `SMTP_HOST` là mailpit.
- `PAYMENT_PROVIDER=mock` bắt buộc trong POC; nếu khác → từ chối.
- `EVENT_ID`, URL parse hợp lệ.
- Log cấu hình đã che secret.

## Truy cập dữ liệu

### Quy tắc
- Mọi query có tranh chấp nằm trong `domain::repo`; handler không mở transaction.
- Chuẩn đích: `sqlx::query!`/`query_as!` + `.sqlx`. **Hiện tại:** dùng `query_as`/`query_scalar` runtime có tham số để build không cần DB; `.sqlx` chưa commit. Đây là nợ kỹ thuật đã ghi trong decision log (D-16).
- Build/CI: `SQLX_OFFLINE=true`.
- Không nối chuỗi SQL; danh sách id dùng `= ANY($1)`.
- Transaction: `pool.begin()` → gọi repo nhận `&mut PgConnection` → commit. Rollback tự động khi drop.
- Không gọi Redis/HTTP/email trong transaction.
- Đọc nhiều bảng trong một query nếu tránh N+1; ví dụ seat map, stats.
- Mọi update trạng thái kèm điều kiện trạng thái cũ (`WHERE status='valid'`) để idempotent.

### Mẫu giữ chỗ

```rust
pub async fn create_hold(
    tx: &mut PgConnection,
    req: &HoldRequest,
    event_id: Uuid,
    now: DateTime<Utc>,
) -> Result<Order, DomainError> {
    // 1. idempotency replay (SELECT ...)
    // 2. quota upsert ... RETURNING quantity
    // 3. lock inventory (seated: id ANY + zone; standing: zone + LIMIT)
    // 4. insert order
    // 5. update inventory held + order_id
    // 6. insert order_items with zones.price
    Ok(order)
}
```

Bắt `23505` unique violation ở bước insert order → rollback, đọc lại theo key. Bắt `40P01` deadlock → retry tối đa 3 lần (chỉ ở worker/batch hoặc hold nếu cần).

### Pool

- `PgPoolOptions`: `max_connections=DB_MAX_CONNECTIONS`, `acquire_timeout=3s`, `idle_timeout=10m`, `max_lifetime=30m`.
- `after_connect`: `SET TIME ZONE 'UTC'`, `SET statement_timeout = '10s'` (đề xuất).
- Không giữ connection khi gọi SMTP/Redis lâu.

## Auth

### JWT

```rust
#[derive(Serialize, Deserialize)]
struct Claims { typ: String, exp: usize, iat: usize, /* ... */ }
```

- HS256, `JWT_SECRET`; `exp` bắt buộc; `typ` bắt buộc.
- Tách struct cho `AdmClaims`, `BuyerClaims`, `PayClaims`, `ViewClaims`, `StaffClaims`.
- Verify: chữ ký → hạn → typ → claim bắt buộc.
- Extractor Axum: `AdmissionToken`, `BuyerToken`, `StaffToken(role)`, `ViewOrBuyerToken`.
- Staff role: `admin`/`gate`; stats yêu cầu admin.

### Mật khẩu staff

- Argon2id, salt ngẫu nhiên; hash khi seed; verify khi login.
- Verify là CPU-bound → `tokio::task::spawn_blocking`.
- Không log mật khẩu/hash; rate limit login 5/phút/IP.

### OTP

- Sinh 6 số bằng CSPRNG (`OsRng`), không dùng `rand::thread_rng` cho bảo mật nếu không rõ.
- Lưu Redis `otp:{eid}:{email}` = HMAC(OTP_SECRET, code) + attempts, TTL 300 s.
- So sánh constant-time; sai 5 lần xóa; đúng xóa + cấp buyer token.
- `LOADTEST_MODE=true` → code `000000` (chỉ dev/load).
- Gửi email trực tiếp trong background task; không qua outbox.

## Redis

| Mục đích | Key | TTL |
|---|---|---|
| Queue seq | `q:{eid}:seq` | — |
| Waiting | `q:{eid}:waiting` ZSET | — |
| Seen | `q:{eid}:seen` ZSET | — |
| Active | `q:{eid}:active` ZSET | token expiry |
| OTP | `otp:{eid}:{email}` | 300 s |
| Rate limit | `rl:{scope}:{key}:{window}` | window |
| Seat cache | `seats:{zone_id}` | 2 s |

- Dùng `MultiplexedConnection` clone; reconnect tự động.
- Lua script cho join/status/admit để atomic.
- Redis lỗi: endpoint phụ thuộc trả 503 `SERVICE_UNAVAILABLE`; log cảnh báo; không fallback sang PostgreSQL cho queue.
- Không đặt nguồn sự thật ghế vào Redis.

## Worker

### Nhả ghế (`expiry`)

- Mỗi 10 s; batch `EXPIRY_BATCH_SIZE` (mặc định 500), lặp đến khi hết đơn quá hạn; `ORDER BY expires_at FOR UPDATE SKIP LOCKED`.
- Xử lý theo thứ tự `(event_id, email)` để giảm deadlock.
- Với mỗi đơn: nhả inventory held, trừ quota, set `expired`.
- Deadlock `40P01`: implementation hiện tại log lỗi và để tick sau chạy lại; retry 3 lần trong cùng tick chưa triển khai (POC debt).
- Log số đơn nhả, thời gian chạy.

### Outbox (`outbox`)

- Mỗi 2 s; claim tối đa 20 bản ghi bằng một `UPDATE ... RETURNING` như đặc tả.
- Gửi email ngoài transaction.
- Thành công: `sent_at=now()`. Lỗi: `last_error`, `next_attempt_at = now() + 2^attempts` giây (cap 1 giờ).
- `attempts >= 10` → dừng, log cảnh báo; metric backlog.
- Có thể gửi trùng nếu worker chết giữa chừng; chấp nhận POC.

### Admit queue (`queue_admit`)

- Mỗi 1 s; một Lua script:
  1. xóa active hết hạn;
  2. xóa waiting không poll quá 60 s;
  3. chuyển `min(admit_per_second, max_active - ZCARD(active))` sid đầu hàng sang active, gán expiry token.
- Trước `sale_opens_at`: không admit.
- Idempotent; nhiều worker vẫn atomic nhờ Lua.

### Graceful shutdown

- `tokio::signal::ctrl_c` + SIGTERM.
- Set `CancellationToken`; loop thoát sau tick hiện tại; đóng pool.
- Không dùng `std::process::exit` giữa transaction.

## Email

- `lettre::AsyncSmtpTransport` (tokio1 + rustls/native-tls tùy môi trường).
- `MAIL_FROM` parse `Mailbox`; `ADMIN_EMAIL` cho needs_refund.
- Template tiếng Việt: tên sự kiện, danh sách ghế, link `{PUBLIC_URL}/tickets/{order_id}#t={view_token}`.
- Không đính QR, không đính token trong log.
- Dev/load: Mailpit. Demo: SMTP thật, xác thực SPF/DKIM.

## QR

```text
qr = "T1." + b64url(JSON{"t":ticket_id,"e":event_id}) + "." + b64url(Ed25519(sign(phần trước dấu chấm cuối)))
```

- Key Ed25519 từ `QR_SIGNING_KEY` (32 byte base64); key id `T1` cho phép xoay sau này.
- Ký khi trả vé (sau `qr_reveal_at`) hoặc khi FULFIL; cache? Không cần.
- Verify: parse → kiểm độ dài → verify chữ ký → kiểm event → update atomic.
- Không log payload QR.

## Webhook

- Đọc **raw body** (`Bytes`) trước khi parse JSON; verify HMAC trên `timestamp + "." + raw_body`.
- `X-Timestamp` lệch > 300 s → 401.
- So sánh constant-time (`subtle::ConstantTimeEq`).
- Parse JSON sau khi verify.
- Xử lý trong một transaction; idempotent theo `provider_txn_id`.

## Mock gateway

- `POST /orders/{id}/pay`: kiểm buyer + pending + chưa hết hạn; cấp pay token `typ=pay`, `oid`; trả `redirect_url=/mock-gateway#t=...`.
- `POST /mock-gateway/complete`: verify pay token; outcome:
  - success → gửi webhook ngay (self-POST nội bộ, ký HMAC).
  - fail → webhook `failed`.
  - delayed → `tokio::spawn` sleep rồi gửi; mất khi restart chấp nhận.
  - duplicate → gửi cùng `provider_txn_id` 3 lần song song.
- Không cho outcome khác; `delay_seconds` 1..900.
- Chỉ mount route khi `PAYMENT_PROVIDER=mock`.

## Observability

- `tracing` JSON; mỗi request có `request_id`, method, path, status, latency, user email hash? **Không log email thô**; nếu cần log prefix + `sha256`.
- Metrics:
  - `http_requests_total{route,method,status}`
  - `http_request_duration_seconds{route}` histogram
  - `db_pool_connections{state}`
  - `queue_waiting`, `queue_active`
  - `orders_total{status}`
  - `outbox_pending`, `outbox_oldest_age_seconds`
  - `needs_refund_total`
  - `checkin_total{result}`
- `/metrics` bind nội bộ hoặc qua server; không public Caddy.
- Log lỗi nghiêm trọng khi FULFIL không đủ số dòng inventory.

## Hiệu năng

| Điểm | Cách làm |
|---|---|
| Giữ chỗ | Transaction ngắn; `SKIP LOCKED`; index `inventory_available` |
| Seat map | Một query theo zone; cache 2 s; nén Caddy |
| Stats | Aggregate một query; index theo zone/status |
| Expiry | Batch 100; `SKIP LOCKED`; tránh quét toàn bảng |
| Outbox | Claim batch; gửi ngoài transaction |
| Auth | Argon2 verify trong `spawn_blocking` |
| Redis | Pipeline/Lua; connection multiplexed |
| JSON | Tránh clone lớn; dùng `&str`/`Bytes` |

## Testing

- Unit: `#[cfg(test)]` trong module; QR, HMAC, request hash, quota rules, JWT typ, email normalize.
- Integration: `api/crates/server/tests/` với PostgreSQL + Redis thật.
  - Harness tạo DB riêng (`sqlx::test` hoặc script), chạy migration, seed tối thiểu.
  - Redis dùng DB index riêng, `FLUSHDB` trước test.
  - Test đồng thời dùng `tokio::sync::Barrier`, `JoinSet`.
  - Chạy I1–I5 sau mỗi test.
- Không mock DB cho test tranh chấp.
- CI: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, `SQLX_OFFLINE=true cargo build`.

## Checklist Rust profile

- [ ] `cargo fmt --check` sạch.
- [ ] `cargo clippy -- -D warnings` sạch; `unwrap_used`/`expect_used` bị deny ở code không test.
- [ ] Không có `sqlx::query` nối chuỗi; `.sqlx` cập nhật.
- [ ] Mọi handler trả `AppError`; không panic.
- [ ] Transaction bao trùm đúng phạm vi; không I/O mạng trong transaction.
- [ ] Thời gian UTC; tiền `i64`.
- [ ] Log không có OTP/token/QR/PII.
- [ ] Worker idempotent; chạy 2 instance không hỏng dữ liệu.
- [ ] Test tranh chấp chạy DB thật; I1–I5 sạch.
- [ ] `cargo audit` không có lỗi nghiêm trọng.

## Anti-patterns cấm

- `SELECT *` rồi xử lý thủ công khi đã có DTO.
- `unwrap()` trong handler/repo.
- Gọi `reqwest`/SMTP/Redis trong transaction.
- Dùng Redis làm nguồn sự thật ghế.
- Sửa migration đã merge.
- Thêm `tokio::spawn` không theo dõi trong request path (trừ mock gateway delay có chủ đích).
- Log toàn bộ payload webhook/QR.
- Trả 403 cho sai chủ đơn (phải 404).
