# 10. Kiểm thử

## Chiến lược

```text
        ┌─────────────┐
        │  k6 (load)  │  máy khác, NFR
        ├─────────────┤
        │ Playwright  │  E2E trên compose
        ├─────────────┤
        │ Integration │  PostgreSQL + Redis thật, tranh chấp
        ├─────────────┤
        │    Unit     │  cargo test, Vitest
        └─────────────┘
```

Nguyên tắc:
- Test tranh chấp **không mock** PostgreSQL/Redis.
- Mỗi test đồng thời chạy I1–I5 sau khi xong.
- `409 SOLD_OUT`/`SEAT_UNAVAILABLE` là kết quả hợp lệ, không tính lỗi.
- Không nới test để qua CI.

## Môi trường

| Tầng | Công cụ | Phạm vi |
|---|---|---|
| Unit BE | `cargo test` | QR, HMAC, JWT typ, request hash, quota, format |
| Unit FE | Vitest | format, error map, session, selection, countdown |
| Integration | `cargo test` + PG17 + Redis7 | Luồng 05-flows, đồng thời, idempotency |
| E2E | Playwright | Mua → email → vé → soát → từ chối |
| Load | k6 từ máy khác | 5 kịch bản |
| Contract | OpenAPI validate + type generation | FE/BE khớp |

## Unit tests (bắt buộc)

| Mã | Đối tượng | Kỳ vọng |
|---|---|---|
| UT-01 | QR sign/verify | Vòng tròn đúng; sửa 1 ký tự fail |
| UT-02 | QR sai key | fail |
| UT-03 | HMAC webhook | Đúng pass; sai fail; timestamp lệch fail |
| UT-04 | JWT | Đúng typ pass; sai typ fail; hết hạn fail; chữ ký sai fail |
| UT-05 | Request hash | Cùng input cùng hash; đổi thứ tự seat_ids không đổi |
| UT-06 | Quota rule | 4 max; vượt fail |
| UT-07 | Email normalize | trim + lowercase |
| UT-08 | Money format | `2.500.000 ₫` |
| UT-09 | Countdown offset | Lệch giờ máy khách không ảnh hưởng |
| UT-10 | Seat tuple guard | Parse đúng/sai |
| UT-11 | Error map | code → message tiếng Việt |
| UT-12 | Order state transition | Chỉ hợp lệ pending→paid/expired/cancelled/needs_refund |
| UT-13 | Inventory transition | available↔held, held→sold |
| UT-14 | Ticket transition | valid→used; used không dùng lại |
| UT-15 | OTP hash | Không lưu plaintext; constant-time compare |

## Integration tests (IT-01…IT-16)

| Mã | Cho trước, khi | Thì |
|---|---|---|
| IT-01 | 1 ghế trống, 1.000 yêu cầu giữ song song (email khác nhau) | 1 thành công, 999 `SEAT_UNAVAILABLE` |
| IT-02 | 1 email, 10 đơn song song mỗi đơn 2 vé | đúng 2 đơn thành công (4 vé) |
| IT-03 | Khu đứng còn 3 chỗ, hai đơn 2 vé song song | 1 thành công, 1 `SOLD_OUT`, còn 1 chỗ |
| IT-04 | Cùng idempotency key, gửi 5 lần song song | 1 đơn, các lần khác trả cùng đơn |
| IT-05 | Cùng key, nội dung khác | `IDEMPOTENCY_MISMATCH` |
| IT-06 | Đơn quá hạn, chạy job nhả chỗ | `expired`, ghế trống, hạn mức trả lại |
| IT-07 | Webhook cùng txn gửi 3 lần song song | 1 payment, đủ vé một lần, 1 outbox |
| IT-08 | Tiền về sau hết hạn, ghế còn trống | `paid`, vé được cấp |
| IT-09 | Tiền về sau hết hạn, ghế đã bán người khác | `needs_refund`, hạn mức không đổi |
| IT-10 | Sai số tiền | không có vé, `needs_refund`, ghế được nhả |
| IT-11 | Webhook chữ ký sai hoặc quá 5 phút | 401, không đổi dữ liệu |
| IT-12 | Hai lần quét song song một vé | 1 `accepted`, 1 `already_used` |
| IT-13 | QR bị sửa 1 ký tự | `invalid_signature` |
| IT-14 | OTP sai 5 lần | mã bị hủy |
| IT-15 | Admit khi active đầy | không ai được thêm |
| IT-16 | Hai worker chạy cùng lúc | không nhả/gửi một mục hai lần trong điều kiện bình thường |

### Harness integration

- Thư mục: `api/crates/server/tests/`.
- `common/mod.rs`: tạo DB test (`sqlx::test` hoặc `CREATE DATABASE`), chạy migration, seed tối thiểu (1 event, 1 zone, N inventory), Redis DB index riêng + `FLUSHDB`.
- Đồng thời: `tokio::sync::Barrier` + `JoinSet`; `#[tokio::test(flavor = "multi_thread", worker_threads = 4)]`.
- Assert invariants sau mỗi test: gọi hàm `assert_invariants(pool)` chạy I1–I5.
- Không dùng `serial_test` trừ khi thật cần; ưu tiên DB riêng.
- Test webhook: dựng router Axum trong test, gọi `oneshot`; hoặc gọi handler trực tiếp.

### Test data

- Event cố định; zone nhỏ (10–100 ghế) cho test nhanh.
- Email `test-{uuid}@example.com`.
- Staff test với hash Argon2id sinh một lần.
- Không dùng seed 50.000 cho integration; seed riêng.

## E2E (Playwright)

| Mã | Kịch bản | Kỳ vọng |
|---|---|---|
| E2E-01 | Vào queue → admit → OTP → chọn ghế → giữ → thanh toán → nhận vé | Vé hiển thị, QR sau reveal |
| E2E-02 | Mở email vé (Mailpit API) | Thấy QR inline + link view token; mở link không cần OTP lại |
| E2E-03 | Staff login → quét QR → quét lại | Xanh rồi đỏ `already_used` |
| E2E-04 | Checkout hết hạn | Nút khóa, báo hết giờ |
| E2E-05 | Queue reload | Giữ vị trí |
| E2E-06 | Staff `gate` mở stats | Bị chặn |
| E2E-07 | Vé trước `qr_reveal_at` | Không có QR trong response/UI |

Cấu hình:
- Chạy trên compose với `LOADTEST_MODE=true` (OTP `000000`), `QUEUE_ADMIT_PER_SECOND` cao.
- Mailpit API đọc email: `GET http://localhost:8025/api/v1/messages`.
- Scan: dùng ô nhập mã thủ công (headless không có camera) hoặc mock camera.
- Reset DB/Redis trước mỗi spec hoặc mỗi suite.

## Load test (k6)

| File | Tải | Ngưỡng |
|---|---|---|
| `hot_seat.js` | 1.000 VU cùng 1 ghế | đúng 1 lần 201; không 5xx |
| `queue.js` | 10.000 VU poll 10 phút | lỗi < 0,5%; p95 status < 300 ms |
| `onsale.js` | tăng đến 100 đơn/s, mua đến hết 50.000 | p95 `POST /orders` < 500 ms; 5xx < 0,5%; I1–I5 sạch |
| `checkin.js` | 20 req/s | p95 < 500 ms |
| `chaos` (thủ công) | chạy `onsale.js`, restart server/worker/redis lần lượt | I1–I5 sạch; tự phục hồi |

Quy tắc:
- Chạy từ máy khác, không tranh CPU.
- `LOADTEST_MODE=true`, SMTP=Mailpit, `QUEUE_ADMIT_PER_SECOND=100`.
- Mỗi VU email riêng.
- Seed lại trước mỗi scenario; xóa Redis.
- `409` không tính lỗi.
- Sau mỗi scenario chạy I1–I5 + D1–D7.

## Invariants

Chạy sau mọi test đồng thời và mọi load scenario:

```sql
-- I1..I5 trong docs/system/02-domain-model.md
-- Kỳ vọng: 0 dòng
```

Thêm kiểm tra:
- `count(inventory) = 50000` sau seed.
- `sum(order_items.price) = orders.total`.
- `count(tickets)` của paid = quantity.
- `outbox` không có `attempts >= 10` chưa gửi (cảnh báo).

## CI gates

| Gate | Lệnh | Chặn merge |
|---|---|---|
| Rust fmt | `cargo fmt --check` | ✅ |
| Rust lint | `cargo clippy --all-targets -- -D warnings` | ✅ |
| Rust test | `cargo test` | ✅ |
| SQLx offline | `SQLX_OFFLINE=true cargo build` | ✅ |
| Web lint | `pnpm lint` | ✅ |
| Web type | `pnpm tsc --noEmit` | ✅ |
| Web unit | `pnpm test` | ✅ |
| Web build | `pnpm build` | ✅ |
| OpenAPI | validate + regen diff | ✅ |
| Audit | `cargo audit`, `pnpm audit` | ⚠️ (high/critical) |
| E2E | Playwright | ⚠️ nightly/manual |
| Load | k6 | thủ công, trước demo |

## Kết quả đã chạy (2026-12-08)

| Hạng mục | Kết quả |
|---|---|
| Rust unit + integration | 11 unit + 12 integration pass |
| Web unit | 5 pass |
| Playwright E2E | 1 full flow pass |
| Docker build | api + web pass |
| Full compose + Caddy | pass qua `:8443` override |
| k6 | **chưa chạy** — chưa có k6/máy đích |

## Báo cáo test tải

`loadtest/REPORT.md`:

| Mục | Nội dung |
|---|---|
| Máy | CPU, RAM, disk, OS, Docker |
| Commit | SHA |
| Cấu hình | env, pool, queue, PG tuning |
| Kết quả | p50/p95/p99, RPS, lỗi, CPU/RAM |
| Invariants | I1–I5, D1–D7 |
| Điểm nghẽn | DB lock, pool, CPU, Redis, network |
| Kết luận | Đạt/không đạt NFR; đề xuất |

Không đạt phải ghi đúng, không làm tròn.

## Definition of Done cho test

- [ ] AC của task có test tương ứng.
- [ ] Test tranh chấp chạy DB thật; không mock.
- [ ] I1–I5 sạch sau test.
- [ ] `make lint test` xanh.
- [ ] Không có test bị skip vô lý.
- [ ] Log test không chứa PII/secret.
- [ ] CI xanh trên PR.
