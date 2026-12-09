# 00. Master plan — POC bán vé online

## 1. Mục tiêu

Chứng minh một hệ thống **Next.js + Rust** bán được **50.000 vé** dưới tải cao mà **không bán trùng ghế**, trong **6 tuần**, trên **một máy chủ**.

Ưu tiên:
1. Không bán trùng (mọi test).
2. Chịu tải mở bán (NFR-01/02/03).
3. Hoàn thành luồng mua → vé → soát vé → doanh số.

## 2. Hiện trạng

| Hạng mục | Thực tế |
|---|---|
| Spec | Đầy đủ trong `ticketing-poc-docs/` |
| System docs | Đầy đủ trong `docs/system/` |
| Plan | File này + các file trong `docs/plan/` |
| Code | ✅ P0–P3 implemented; P4 scripts; P5 partial |
| Git | ✅ init, chưa commit |
| Compose/Caddy/env | ✅ `infra/`; full stack verify qua Caddy |
| Migration | `0001_init.sql` |
| OpenAPI | ✅ contract chính; ⚠️ còn thiếu response lỗi chi tiết |
| CI/Test/Loadtest | ✅ CI file, unit/integration/E2E; k6 chưa chạy |

**Khoảng trống lớn nhất hiện tại:** k6 trên máy đích, CI remote, backup/restore, demo và review người T07/T09. Code + test local đã có.

## 3. Giả định kế hoạch

| Giả định | Giá trị | Nếu sai |
|---|---|---|
| Bắt đầu | 14/12/2026 | Dịch timeline |
| Thời lượng | 6 tuần | Cắt T14/T18 nếu trễ |
| Nhân sự | 1 BE Rust, 1 FE Next.js, 0.5 QA | Giảm scope |
| Môi trường | 1 máy 8 vCPU/16GB | Không kết luận NFR |
| k6 | Máy riêng | Không đo tải chính xác |
| Email | Mailpit dev; Brevo/SMTP demo | Dùng Mailpit |
| Thanh toán | Mock | Không đổi |
| Ngôn ngữ | Tiếng Việt | Không i18n |

## 4. Workstreams

| Workstream | Owner | Phạm vi | File |
|---|---|---|---|
| Foundation | BE + FE | Repo, toolchain, DB, API nền, trang chủ | `01-foundation.md` |
| Backend core | BE | Domain, hold, expiry, payment, ticket, queue, checkin, stats | `02-backend-rust.md` |
| Frontend | FE | Routes, screens, seat map, QR, staff | `03-frontend-nextjs.md` |
| Data & contracts | BE + FE | Migration, seed, OpenAPI, types | `04-data-and-contracts.md` |
| Infra & DevOps | BE | Docker, compose, Caddy, CI, deploy | `05-infra-devops.md` |
| Security | BE + FE | Auth, rate limit, secret, CSP | `06-security-and-rate-limiting.md` |
| Testing & load | QA + BE + FE | Unit, integration, E2E, k6 | `07-testing-and-load.md` |
| Ops & demo | BE | Metrics, runbook, backup, demo | `08-operations-and-demo.md` |

## 5. Phase map

| Phase | Tuần | Mục tiêu | Task | Gate ra phase |
|---|---|---|---|---|
| **P0 — Nền tảng** | 1 | Repo chạy được một lệnh; DB/seed; API nền; trang sự kiện | T01, T02, T03, T04 | `make up` đủ service; `https://localhost` mở; CI xanh; seed 50.000; event page hiển thị |
| **P1 — Giữ chỗ** | 2 | OTP, seat map, hold, expiry, checkout | T05, T06, T07, T08 | IT-01..IT-06; countdown đúng; review T07 |
| **P2 — Thanh toán & vé** | 3 | Mock gateway, webhook, ticket, QR, email | T09, T10 | IT-07..IT-11; mua trọn luồng; email thật; review T09 |
| **P3 — Queue, soát vé, stats** | 4 | Queue, rate limit, checkin, stats, E2E | T11, T12, T13, T14, T15 | IT-12..IT-16; E2E xanh; demo nội bộ |
| **P4 — Tải & tối ưu** | 5 | k6, metrics, đo, tối ưu | T16, T17 | 5 scenario chạy; REPORT.md; NFR đạt/ghi rõ |
| **P5 — Demo** | 6 | Security, backup, README, demo | T18 | Checklist 07 đủ; restore thử; demo 10 phút |

## 6. Dependency graph

```mermaid
flowchart TD
  T01[T01 Repo] --> T02[T02 DB/seed]
  T01 --> T03[T03 API nền]
  T02 --> T04[T04 Event page]
  T03 --> T04
  T03 --> T05[T05 OTP/token]
  T04 --> T06[T06 Seat map]
  T05 --> T07[T07 Hold]
  T06 --> T07
  T07 --> T08[T08 Expiry + checkout]
  T08 --> T09[T09 Webhook/gateway]
  T09 --> T10[T10 Ticket/QR/email]
  T05 --> T11[T11 Queue]
  T11 --> T12[T12 Rate limit]
  T10 --> T13[T13 Checkin]
  T09 --> T14[T14 Stats]
  T10 --> T15[T15 E2E]
  T11 --> T15
  T12 --> T15
  T13 --> T15
  T14 --> T15
  T15 --> T16[T16 k6/metrics]
  T16 --> T17[T17 Measure]
  T17 --> T18[T18 Finalize]
```

**Critical path:** T01 → T03 → T05 → T07 → T08 → T09 → T10 → T15 → T16 → T17 → T18.

**Song song được:**
- T02 (DB/seed) song song T03 (API nền) sau T01.
- T06 (FE seat map) song song T07 (BE hold) sau T04/T05.
- T11 (queue) song song T09/T10 sau T05.
- T13/T14 (FE staff/stats) song song sau T09/T10.
- T16 (k6) viết sớm từ P3, chạy ở P4.

## 7. Timeline 6 tuần

| Tuần | BE | FE | QA/ chung | Gate |
|---|---|---|---|---|
| 1 (14–20/12) | T01.1–T01.8, T02, T03 | T01 web, T04 | CI, compose, smoke | P0 |
| 2 (21–27/12) | T05, T07, T08 worker | T04, T06, T08 UI | IT-01..IT-06 | P1 |
| 3 (28/12–3/1) | T09, T10 | T09 mock, T10 tickets | IT-07..IT-11, email | P2 |
| 4 (4–10/1) | T11, T12, T13, T14 | T11 queue, T13 scan, T14 stats | IT-12..IT-16, E2E | P3 |
| 5 (11–17/1) | T16, T17 | perf, mobile | k6, report | P4 |
| 6 (18–24/1) | T18 | polish | security, backup, demo | P5 |

Tuần 3 có ngày nghỉ 1/1; dự phòng bằng cách cắt T14/T18 nếu trễ.

## 8. Gate và Definition of Done

### Gate chung mỗi task

- [ ] AC đạt; test tương ứng xanh.
- [ ] `make lint test` xanh.
- [ ] Không có `unwrap`/`expect` mới trong request path.
- [ ] Không log secret/PII/QR/OTP.
- [ ] Tracker cập nhật.
- [ ] Không sửa migration đã merge/protected file nếu chưa duyệt.

### Gate phase

| Phase | Gate bổ sung |
|---|---|
| P0 | `make up` đủ service; `https://localhost`; CI; seed 50k; event page |
| P1 | IT-01..06; review người T07; countdown đúng khi lệch giờ |
| P2 | IT-07..11; email trong Mailpit; QR reveal; review người T09 |
| P3 | IT-12..16; E2E; queue reload; role gate bị chặn stats |
| P4 | 5 k6 scenario; I1–I5 sạch; REPORT.md |
| P5 | Checklist security; restore; demo; README vận hành |

### Definition of Ready (task)

- AC rõ, test được.
- Phụ thuộc đã xong.
- File/module cần sửa đã xác định.
- Không cần quyết định kiến trúc mới.

### Definition of Done (task)

- Code + test + docs cập nhật.
- Lint/type/test xanh.
- Tracker ghi 2–3 dòng.
- Không tạo nợ kỹ thuật ngầm; nếu có, ghi issue.

## 9. Rủi ro

| # | Rủi ro | Xác suất | Tác động | Giảm |
|---|---|---|---|---|
| R1 | Đội chưa quen Rust | Trung bình | Cao | T01 sớm; pair; cắt T14 |
| R2 | PostgreSQL không đạt 100 đơn/s | Trung bình | Cao | Đo sớm T08/T16; giảm admit; tối ưu index/pool; phương án Redis chỉ khi cần |
| R3 | Bán trùng do bug transaction | Thấp | Rất cao | Review T07/T09; IT-01..16; I1–I5; dừng bán khi nghi |
| R4 | Scope creep (admin, nhiều event) | Cao | Trung bình | Bám `docs/system/00-overview.md`; ngoài scope → backlog |
| R5 | Email vào spam/hết hạn mức | Trung bình | Trung bình | Mailpit test; SPF/DKIM; xem vé trên web |
| R6 | Một máy không đủ tải | Trung bình | Cao | Đo P4; tách PG; ghi rõ không đạt |
| R7 | FE seat map 10k lag | Trung bình | Trung bình | Canvas; test sớm T06; fallback form |
| R8 | Queue/Redis lỗi | Thấp | Cao | Lua test; AOF; IT-15/16; chaos |
| R9 | Thiếu người review T07/T09 | Trung bình | Cao | Chốt người trước P1 |
| R10 | Hiểu POC là sẵn sàng bán thật | Trung bình | Cao | Ghi rõ giới hạn trong demo/report |

## 10. Rollback theo phase

| Phase | Rollback | Dữ liệu |
|---|---|---|
| P0 | Revert commit scaffold; `docker compose down -v` | Không có dữ liệu thật |
| P1 | Tắt route hold/queue; giữ DB; revert commit | DB dev có thể reset |
| P2 | Tắt mock gateway; revert commit; không có tiền thật | Payment giả |
| P3 | `QUEUE_ADMIT_PER_SECOND=0`; revert route; giữ dữ liệu | Không xóa order |
| P4 | Revert optimization; giữ schema | Đo lại |
| P5 | Restore backup; tắt demo | Theo backup |

Nguyên tắc: rollback code không được xóa dữ liệu nghiệp vụ; nếu cần restore, dùng backup + I1–I5.

## 11. Nhân sự và trách nhiệm

| Vai trò | Người | Trách nhiệm |
|---|---|---|
| BE Rust | 1 | API, domain, worker, migration, infra |
| FE Next.js | 1 | Route, UI, seat map, QR, E2E |
| QA | 0.5 | IT, E2E, k6, report |
| Reviewer | 1 (kiêm) | T07, T09 bắt buộc |
| BTC | — | Chốt scope, server, domain, demo |

## 12. Cadence

- **Daily 15 phút:** hôm qua, hôm nay, blocker.
- **Cuối phase:** demo nội bộ 15 phút + gate checklist.
- **Weekly:** cập nhật risk + timeline.
- **Trước demo:** dry run 2 lần.

## 13. Quyết định cần chốt trước P0

| # | Quyết định | Đề xuất | Ảnh hưởng |
|---|---|---|---|
| D1 | CI provider | GitHub Actions | T01 |
| D2 | UUIDv7 | Có | ID toàn hệ thống |
| D3 | QR scanner | `@zxing/browser` | T13 |
| D4 | Giữ quota 0 | Có | I5/T07 |
| D5 | CSP | Strict, fallback inline | SEC |
| D6 | `chrono` vs `time` | `chrono` | BE |
| D7 | Email provider | Brevo free | Demo |
| D8 | Server/domain | Có trước T17 | NFR |

## 14. Kế hoạch cắt scope nếu trễ

Thứ tự cắt:
1. T14 (stats) — chỉ demo số liệu; API vẫn có.
2. T18 phần demo phụ — giữ checklist security tối thiểu.
3. T12 rate limit nâng cao — giữ OTP/login cơ bản.
4. T13 UI đẹp — giữ chức năng quét + nhập tay.

Không cắt: T07, T09, I1–I5, backup, security tối thiểu.

## 15. Liên kết

- Phase plan: `docs/codexminimal/plans/2026-12-08-ticketing-poc-phase-plan.md`
- Tracker: `docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md`
- System docs: `docs/system/README.md`
- Profile: `docs/ai/stack-profile.md`
