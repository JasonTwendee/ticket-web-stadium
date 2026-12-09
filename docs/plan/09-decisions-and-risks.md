# 09. Quyết định và rủi ro

## Decision log

| ID | Ngày | Quyết định | Lý do | Trạng thái | Ảnh hưởng |
|---|---|---|---|---|---|
| D-01 | 2026-12-08 | BE Rust modular monolith (`domain/server/worker`) | Đội nhỏ, 1 sự kiện | ✅ Chốt | Toàn BE |
| D-02 | 2026-12-08 | FE Next.js 16 App Router | Cache trang, SEO, đội quen | ✅ Chốt | Toàn FE |
| D-03 | 2026-12-08 | PostgreSQL là nguồn sự thật của ghế | Không đồng bộ hai nơi | ✅ Chốt | Hold, test |
| D-04 | 2026-12-08 | Redis cho queue/OTP/rate limit/cache | Nhanh, đơn giản | ✅ Chốt | Queue |
| D-05 | 2026-12-08 | Outbox email trong PG | Không mất email | ✅ Chốt | Worker |
| D-06 | 2026-12-08 | JWT header, không cookie | Không CSRF | ✅ Chốt | Auth |
| D-07 | 2026-12-08 | Ký QR Ed25519, key id `T1` | Offline-ready sau này | ✅ Chốt | QR |
| D-08 | 2026-12-08 | UUIDv7 cho ID mới | Sortable, index locality | ✅ Đã dùng `Uuid::now_v7()` | Model |
| D-09 | 2026-12-08 | CI GitHub Actions | Phổ biến, dễ | ✅ File tạo; chưa chạy remote | CI |
| D-10 | 2026-12-08 | QR scanner `@zxing/browser` | Nhẹ, hỗ trợ tốt | ✅ Đã dùng (dynamic import) | FE |
| D-11 | 2026-12-08 | Giữ `purchase_quota` quantity 0 | I5 đơn giản, tránh race delete | ✅ Đã giữ | Quota |
| D-12 | 2026-12-08 | `chrono` cho thời gian | Quen thuộc, sqlx feature | ✅ Đã dùng | BE |
| D-13 | 2026-12-08 | CSP strict, fallback `unsafe-inline` | Next bootstrap | ✅ Đã cấu hình Caddy | Header |
| D-14 | 2026-12-08 | Tài liệu hệ thống ở root `docs/` | User chọn | ✅ Chốt | Docs |
| D-15 | 2026-12-08 | Giữ `ticketing-poc-docs/` read-only | Truy vết | ✅ Chốt | Docs |
| D-16 | 2026-12-08 | SQLx runtime `query_as` thay macro compile-time | Build không phụ thuộc DB; POC ưu tiên chạy được | ✅ Tạm thời | BE repo |
| D-17 | 2026-12-08 | Worker tạo view token khi gửi email | Giữ outbox xử lý độc lập; server không cần giữ secret cho email | ✅ | Worker |
| D-18 | 2026-12-08 | Mock gateway gọi hàm xử lý payment nội bộ | Tránh self-HTTP; vẫn idempotent theo txn | ✅ | Payment |
| D-19 | 2026-12-08 | `/dev/admission` cần `APP_ENV=dev` + `DEV_ROUTES_ENABLED=true`; dev chỉ localhost | Chặn bypass queue ngoài dev | ✅ | Config/routes |
| D-20 | 2026-12-08 | OTP verify bằng Lua atomic; queue lọc ghost theo `seen` | Chống brute force/queue ghost | ✅ | Redis repo |
| D-21 | 2026-12-08 | UI theo `DESIGN.md` (Apple-inspired) | Thống nhất visual, một accent, typography rõ | ✅ | FE toàn bộ |

## Open questions

| ID | Câu hỏi | Cần trước | Đề xuất | Chưa có thì |
|---|---|---|---|---|
| Q-01 | CI provider? | T01 | GitHub Actions | File đã có; chưa chạy remote |
| Q-02 | UUIDv7? | T01 | Có | Đã dùng UUIDv7 |
| Q-03 | QR scanner? | T13 | `@zxing/browser` | Đã dùng, có fallback tay |
| Q-04 | Giữ quota 0? | T07 | Giữ | Đã giữ |
| Q-05 | CSP nonce? | SEC-03 | Thử strict | `unsafe-inline` + ghi chú |
| Q-06 | `chrono`/`time`? | T01 | `chrono` | Chọn khi code |
| Q-07 | Email provider? | Demo | Brevo free | Mailpit |
| Q-08 | Server demo? | T17 | 8vCPU/16GB | Không kết luận NFR |
| Q-09 | Người review T07/T09? | P1 | 1 senior | Agent dừng chờ |
| Q-10 | Có trang admin tạo event? | Ngoài scope | Không | Dùng seed |

## Risk register

| ID | Rủi ro | Xác suất | Tác động | Giảm | Owner |
|---|---|---|---|---|---|
| R-01 | Đội chưa quen Rust | TB | Cao | T01 sớm, pair, cắt T14 | BE lead |
| R-02 | PG không đạt 100 đơn/s | TB | Cao | Đo sớm, index/pool, giảm admit | BE |
| R-03 | Bán trùng | Thấp | Rất cao | Review, IT-01..16, I1–I5 | BE/QA |
| R-04 | Scope creep | Cao | TB | Bám scope, backlog | PM |
| R-05 | Email spam/hạn mức | TB | TB | SPF/DKIM, xem web | BE |
| R-06 | Một máy không đủ | TB | Cao | Đo P4, tách PG, ghi rõ | Ops |
| R-07 | Seat map lag | TB | TB | Canvas, test sớm | FE |
| R-08 | Queue/Redis lỗi | Thấp | Cao | Lua, AOF, chaos | BE |
| R-09 | Thiếu review | TB | Cao | Chốt người P1 | PM |
| R-10 | Hiểu nhầm POC | TB | Cao | Ghi giới hạn demo | PM |
| R-11 | CSP chặn Next | TB | TB | Test sớm, fallback | FE |
| R-12 | OpenAPI lệch | TB | TB | Regen type, contract test | BE/FE |
| R-13 | Flaky E2E | TB | TB | DB riêng, retry có kiểm soát | QA |
| R-14 | Secret lộ | Thấp | Cao | gitignore, audit, rotate | Ops |
| R-15 | Mất dữ liệu | Thấp | Cao | Backup/restore | Ops |

## Change control

Thay đổi phải qua quyết định khi:
- Đổi stack/crate chính.
- Đổi schema phá vỡ dữ liệu.
- Đổi contract API công khai.
- Đổi cơ chế giữ chỗ/thanh toán.
- Thêm dịch vụ/hạ tầng.
- Nới lỏng bảo mật/rate limit.

Quy trình:
1. Ghi proposal ngắn: vấn đề, phương án, ảnh hưởng, rollback.
2. Review người.
3. Cập nhật ADR/decision log.
4. Cập nhật docs/plan/tracker.
5. Nếu protected file: approval riêng.

## Nguyên tắc ưu tiên khi xung đột

1. Không bán trùng.
2. Đúng dữ liệu/tiền.
3. Bảo mật tối thiểu.
4. NFR tải.
5. Trải nghiệm.
6. Thẩm mỹ.

Khi phải chọn giữa "đẹp" và "đúng", chọn đúng. Khi phải chọn giữa "nhanh" và "an toàn dữ liệu", chọn an toàn.

## Ghi chú cho agent

- Không tự chốt Q-01..Q-10 thay người dùng nếu ảnh hưởng lớn; hỏi.
- Khi phát hiện quyết định mới, ghi vào bảng trên + `docs/ai/rule-registry.md` nếu là luật bền.
- Không sửa `ticketing-poc-docs/`.
- Cập nhật tracker sau mỗi task.
