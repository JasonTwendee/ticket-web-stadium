# 07. Kiểm thử và tải

## Mục tiêu

Chứng minh không bán trùng và đạt NFR bằng test có thể lặp lại, không mock chỗ tranh chấp.

## Task tổng quan

| ID | Việc | Phụ thuộc | Gate |
|---|---|---|---|
| QA-01 | Test harness PG/Redis | T01/T02 | P0 |
| QA-02 | Unit tests | T03+ | P0–P3 |
| QA-03 | IT-01..IT-06 | T07/T08 | P1 |
| QA-04 | IT-07..IT-11 | T09 | P2 |
| QA-05 | IT-12..IT-16 | T11–T13 | P3 |
| QA-06 | E2E Playwright | T15 | P3 |
| QA-07 | k6 scripts | T16 | P4 |
| QA-08 | Chạy load + report | T17 | P4 |
| QA-09 | Chaos | T17 | P4 |
| QA-10 | Regression suite | T18 | P5 |

---

## QA-01 — Test harness

**File:** `api/crates/server/tests/common/mod.rs`.

**Việc làm**
- Tạo DB test riêng:
  - `sqlx::test` (nếu phù hợp) hoặc `CREATE DATABASE test_<uuid>`.
  - Chạy `sqlx::migrate!`.
  - Seed tối thiểu: 1 event, zone nhỏ, inventory.
- Redis: dùng DB index riêng (`REDIS_URL/15`?) và `FLUSHDB` trước test.
- `assert_invariants(pool)` chạy I1–I5.
- Helper tạo token, order, inventory.
- Chạy song song an toàn; tránh dùng chung event id.

**Đạt:** 1 test mẫu xanh; DB/Redis sạch sau test.

## QA-02 — Unit tests

| Mã | Test | Task |
|---|---|---|
| UT-01 | QR sign/verify | T10 |
| UT-02 | QR sửa 1 ký tự | T10 |
| UT-03 | HMAC webhook | T09 |
| UT-04 | JWT typ/exp/sig | T03 |
| UT-05 | Request hash | T07 |
| UT-06 | Quota | T07 |
| UT-07 | Email normalize | T05 |
| UT-08 | Money format | T04 |
| UT-09 | Countdown offset | T08 FE |
| UT-10 | Seat tuple guard | T06 FE |
| UT-11 | Error map | T04 FE |
| UT-12 | Order transition | T07 |
| UT-13 | Inventory transition | T07 |
| UT-14 | Ticket transition | T13 |
| UT-15 | OTP hash | T05 |

## QA-03 — IT-01..IT-06

| Mã | Test | File gợi ý |
|---|---|---|
| IT-01 | 1 ghế, 1.000 song song | `tests/holds.rs` |
| IT-02 | 1 email, 10 đơn ×2 | `tests/holds.rs` |
| IT-03 | Khu đứng 3 chỗ, 2 đơn ×2 | `tests/holds.rs` |
| IT-04 | Cùng key 5 lần | `tests/idempotency.rs` |
| IT-05 | Cùng key khác nội dung | `tests/idempotency.rs` |
| IT-06 | Hết hạn + worker | `tests/expiry.rs` |

**Cách viết IT-01**
```rust
let barrier = Arc::new(Barrier::new(1000));
let mut set = JoinSet::new();
for i in 0..1000 {
    let pool = pool.clone();
    let barrier = barrier.clone();
    set.spawn(async move {
        barrier.wait().await;
        create_hold(&pool, email_i, seat_id).await
    });
}
// đếm success = 1; còn lại SeatUnavailable
// assert_invariants
```

**Đạt:** đúng kỳ vọng; I1–I5 sạch; chạy < 30 s (mục tiêu).

## QA-04 — IT-07..IT-11

| Mã | Test |
|---|---|
| IT-07 | Webhook cùng txn 3 lần |
| IT-08 | Trễ + ghế còn |
| IT-09 | Trễ + ghế mất |
| IT-10 | Sai số tiền |
| IT-11 | Sai chữ ký/quá 5 phút |

**Lưu ý:**
- Tạo webhook body + chữ ký thật.
- Dùng handler/router thật; không mock DB.
- Kiểm outbox count, payment count, ticket count.

## QA-05 — IT-12..IT-16

| Mã | Test |
|---|---|
| IT-12 | Hai scan song song |
| IT-13 | QR sửa 1 ký tự |
| IT-14 | OTP sai 5 lần |
| IT-15 | Admit khi active đầy |
| IT-16 | Hai worker |

**Lưu ý:**
- IT-15 dùng Redis thật; set `QUEUE_MAX_ACTIVE=1`.
- IT-16 chạy hai task worker cùng lúc; assert không nhả/gửi hai lần.

## QA-06 — E2E

Xem `03-frontend-nextjs.md` T15. Kịch bản E2E-01..07.

**Đạt:** xanh trên compose; screenshot/video khi fail.

## QA-07 — k6 scripts

**Thư mục**
```text
loadtest/
  lib/{auth,queue,orders,checkin,util}.js
  hot_seat.js
  queue.js
  onsale.js
  checkin.js
  chaos.md
  REPORT.md
```

**Yêu cầu chung**
- `BASE_URL` env.
- Mỗi VU email riêng.
- `LOADTEST_MODE=true`.
- `thresholds` theo NFR.
- `409` không tính lỗi.
- Setup: reset seed? k6 không nên reset DB; dùng script trước.

### `hot_seat.js`
- 1.000 VU cùng một `seat_id`.
- Đếm 201 = 1; còn lại 409.
- Threshold: `http_req_failed` chỉ tính 5xx.

### `queue.js`
- 10.000 VU join + poll 10 phút.
- Threshold: lỗi < 0,5%; p95 status < 300 ms.

### `onsale.js`
- Ramping đến 100 đơn/s; mua đến hết 50.000.
- Threshold: p95 `POST /orders` < 500 ms; 5xx < 0,5%.
- Sau chạy: I1–I5.

### `checkin.js`
- 20 req/s; vé đã tạo trước.
- Threshold: p95 < 500 ms.

### `chaos.md`
- Chạy `onsale.js`; lần lượt restart server, worker, redis.
- Ghi thời gian gián đoạn; chạy I1–I5.

### Task T16 chi tiết

| ID | Việc | Đạt |
|---|---|---|
| T16.1 | `loadtest/lib/*` (auth, queue, orders, checkin, util) | dùng chung, không copy |
| T16.2 | `hot_seat.js` | đúng 1×201, không 5xx |
| T16.3 | `queue.js` | 10k VU, lỗi <0,5%, p95 <300ms |
| T16.4 | `onsale.js` | ramp 100/s, p95 <500ms, 5xx <0,5% |
| T16.5 | `checkin.js` | 20 rps, p95 <500ms |
| T16.6 | `chaos.md` + metrics | chạy được; I1–I5 |

### Task T17 chi tiết

| ID | Việc | Đạt |
|---|---|---|
| T17.1 | Chạy `hot_seat` | ghi p50/p95/p99 |
| T17.2 | Chạy `queue` | ghi lỗi/p95 |
| T17.3 | Chạy `onsale` đến hết vé | ghi RPS/p95/5xx |
| T17.4 | Chạy chaos | ghi gián đoạn/phục hồi |
| T17.5 | `loadtest/REPORT.md` | đầy đủ mục, kết luận NFR |

## QA-08 — Chạy load

**Điều kiện**
- Máy 8 vCPU/16GB; k6 máy khác.
- `LOADTEST_MODE=true`; SMTP Mailpit; `QUEUE_ADMIT_PER_SECOND=100`.
- Seed sạch; Redis flush.
- Commit SHA ghi lại.

**Quy trình**
1. Smoke 1 VU.
2. `hot_seat` (nhanh).
3. `queue`.
4. `onsale`.
5. `checkin`.
6. Chaos.
7. I1–I5 + D1–D7.
8. Ghi report.

**Đạt:** report đầy đủ; đạt/không đạt ghi rõ.

## QA-09 — Chaos

| Thí nghiệm | Kỳ vọng |
|---|---|
| Restart server giữa onsale | Không bán trùng; client retry được |
| Restart worker | Ghế vẫn được nhả sau restart; outbox không mất |
| Restart Redis | Queue reset; người có token vẫn mua; không bán trùng |
| Kill worker giữa outbox | Có thể gửi trùng; không mất vé |
| PG chậm/khóa | 503 có kiểm soát; không treo |

## QA-10 — Regression

- Chạy toàn bộ unit + integration trước demo.
- E2E full.
- I1–I5 trên DB demo.
- Không skip test.

## Report template

```markdown
# Load test report — <date>

## Môi trường
- Máy: ...
- Commit: ...
- Env: ...
- Seed: 50.000

## Kết quả
| Scenario | RPS | p50 | p95 | p99 | 5xx | Ghi chú |
|---|---|---|---|---|---|---|

## Invariants
I1–I5: 0 dòng
D1–D7: ...

## Điểm nghẽn
...

## Kết luận
Đạt/không đạt NFR-...
```

## CI

- Unit/integration mỗi PR.
- E2E nightly/manual.
- Load thủ công trước demo.
- Không chạy k6 trong CI thường.

## Gate test

- [ ] QA-01..06 xong trước P3.
- [ ] QA-07/08 xong P4.
- [ ] QA-09 P4.
- [ ] QA-10 P5.
- [ ] I1–I5 sạch mọi lần.
