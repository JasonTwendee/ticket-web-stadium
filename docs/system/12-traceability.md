# 12. Truy vết và quyết định

## Luật nghiệp vụ → luồng → test → task

| Luật | Luồng | Test | Task |
|---|---|---|---|
| BR-01 Một chỗ một vé | D, G, I | IT-01, IT-12, I1 | T07, T09, T13 |
| BR-02 Giữ 10 phút | D, E | IT-06 | T07, T08 |
| BR-03 Tối đa 4 vé/email | D | IT-02 | T05, T07 |
| BR-04 1–4 vé/một khu | D | IT-01, IT-03 | T07 |
| BR-05 Điều kiện mở bán/token | A, B, D | IT-15 | T05, T07, T11 |
| BR-06 Ngồi chọn ghế, đứng chọn số lượng | C, D | IT-01, IT-03 | T06, T07 |
| BR-07 All-or-nothing | D | IT-01, IT-03 | T07 |
| BR-08 Lỗi thanh toán vẫn pending | F | IT-10 | T09 |
| BR-09 Tiền về trễ | F, H | IT-08, IT-09, IT-10 | T09 |
| BR-10 QR chỉ sau reveal | G, I | E2E-01, E2E-07 | T10 |
| BR-11 Một vé một lần | I | IT-12 | T13 |
| BR-12 Giá từ DB | D | UT-06, IT-10 | T07 |

## User story → route/API → task

| User story | Route | API | Task |
|---|---|---|---|
| US-01 Xếp hàng | `/queue` | `/queue/join`, `/queue/status` | T11, T04 |
| US-02 OTP | `/verify` | `/auth/otp`, `/auth/verify` | T05 |
| US-03 Chọn vé | `/seats`, `/seats/[zoneId]` | `/events/{id}`, `/zones/{id}/seats` | T04, T06 |
| US-04 Thanh toán | `/checkout/[orderId]`, `/mock-gateway` | `/orders`, `/orders/{id}`, `/pay`, `/cancel`, `/mock-gateway/complete` | T07, T08, T09 |
| US-05 Nhận vé | `/tickets/[orderId]` | `/orders/{id}/tickets` | T10 |
| US-06 Soát vé | `/staff/scan` | `/checkin` | T13 |
| US-07 Doanh số | `/staff/stats` | `/admin/stats` | T14 |

## NFR → test → task

| NFR | Test | Task |
|---|---|---|
| NFR-01 Queue 10k | `queue.js` | T16, T17 |
| NFR-02 Orders 100/s p95<500 | `onsale.js` | T16, T17 |
| NFR-03 5xx <0,5% | tất cả k6 | T16, T17 |
| NFR-04 Nhả <30 s | IT-06 + metric | T08 |
| NFR-05 Check-in p95<500 | `checkin.js` | T13, T16 |
| NFR-06 Restart không trùng | chaos | T08, T09, T16 |
| NFR-07 360 px | Playwright + manual | T06, T15 |

## IT → task

| IT | Task |
|---|---|
| IT-01..IT-05 | T07 |
| IT-06, IT-16 (nhả chỗ) | T08 |
| IT-07..IT-11 | T09 |
| IT-12, IT-13 | T13 |
| IT-14 | T05 |
| IT-15 | T11 |
| IT-16 (outbox/worker) | T08, T10 |

## ADR → module

| ADR | Module/khu vực |
|---|---|
| ADR-01 | Toàn repo, compose |
| ADR-02 | `domain::repo::orders`, migration index |
| ADR-03 | `inventory`, `domain::rules::hold` |
| ADR-04 | `server::auth`, FE `session.ts` |
| ADR-05 | `outbox`, `worker::jobs::outbox` |
| ADR-06 | `server::routes::queue`, FE `features/queue` |
| ADR-07 (đề xuất) | `domain::model`, seed |
| ADR-08 (đề xuất) | `api-spec`, FE `lib/api` |
| ADR-09 (đề xuất) | `web/src/features` |
| ADR-10 (đề xuất) | `domain::repo::redis` |

## Giả định → ảnh hưởng

| Mã | Giả định | Nếu đổi |
|---|---|---|
| A-01 | 1 sự kiện, 1 BTC | Schema, admin, queue key; **superseded 2026-12-08** by tenant Mỹ Đình + nhiều sự kiện |
| A-02 | Sơ đồ/giá giả | Seed, SVG |
| A-03 | Thanh toán giả lập | Payment module, UI |
| A-04 | 4 vé/email, chưa theo phone | `purchase_quota`, API |
| A-05 | Một đơn một khu | API, UI |
| A-06 | Phone thu nhưng không xác thực | Validation, PII |
| A-07 | Chỉ tiếng Việt | i18n |
| A-08 | Soát vé cần mạng | Kiến trúc tại sân |

## Mâu thuẫn tài liệu đã biết

| # | Mâu thuẫn | Nguồn | Xử lý |
|---|---|---|---|
| 1 | `GET /tickets/{id}` vs `/orders/{id}/tickets` | Bài viết vs OpenAPI | Dùng OpenAPI |
| 2 | `04-api.md` thiếu vài endpoint | 04 vs OpenAPI | OpenAPI là chuẩn; bổ sung docs |
| 3 | OpenAPI chỉ `default` error | OpenAPI vs 04 | Bổ sung response cụ thể ở T15 |
| 4 | Role admin cho stats không mô tả trong OpenAPI | 04 vs OpenAPI | Ghi description + test |
| 5 | `SeatMap.seats` tuple khó dùng TS | OpenAPI vs FE | Giữ contract; type guard |
| 6 | `/dev/admission` không có trong OpenAPI | Cần tạm | Xóa ở T11 |
| 7 | CSP chưa có trong Caddy | 07 checklist vs Caddyfile | ✅ Đã bổ sung CSP trong `infra/Caddyfile` |
| 8 | README gốc nói 18 task, plan mở rộng subtask | README vs plan | Task ID `Txx.y` giữ truy vết |
| 9 | `purchase_quota` quantity 0 giữ hay xóa | 03 vs flows | Đề xuất giữ; chốt ở T07 |
| 10 | UUIDv7 chưa có trong đặc tả | Đề xuất | ✅ Đã dùng UUIDv7 |

## Câu hỏi cần người quyết

| # | Câu hỏi | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| Q-01 | CI provider? | T01, T15 | GitHub Actions — file có, chưa chạy remote |
| Q-02 | Thư viện QR scanner? | T13 | `@zxing/browser` — đã dùng |
| Q-03 | UUIDv7 hay UUIDv4? | Toàn bộ ID | UUIDv7 — đã dùng |
| Q-04 | Giữ quota 0 hay xóa? | I5, T07 | Giữ — đã dùng |
| Q-05 | CSP có cần nonce? | SEC, Next 16 | `unsafe-inline` cho Next bootstrap; có thể siết sau |
| Q-06 | `chrono` hay `time`? | BE | `chrono` — đã dùng |
| Q-07 | Có cần `nextest`? | CI speed | Không bắt buộc — dùng cargo test |
| Q-08 | Deploy POC lên đâu? | T17/T18 | Máy 8vCPU/16GB — chưa có |
| Q-09 | Email provider? | Demo | Mailpit dev; Brevo demo chưa chốt |
| Q-10 | Có cần trang admin tạo event? | Ngoài scope | Không |

## Ma trận task gốc → task chi tiết

| Gốc | Chi tiết trong plan |
|---|---|
| T01 | T01.1–T01.8 (`docs/plan/01-foundation.md`) |
| T02 | T02.1–T02.4 |
| T03 | T03.1–T03.7 |
| T04 | T04.1–T04.6 |
| T05 | T05.1–T05.7 |
| T06 | T06.B1–T06.B4 (BE) + T06.1–T06.6 (FE) |
| T07 | T07.1–T07.9 |
| T08 | T08.1–T08.6 |
| T09 | T09.1–T09.8 |
| T10 | T10.1–T10.7 |
| T11 | T11.1–T11.7 |
| T12 | T12.1–T12.5 |
| T13 | T13.1–T13.6 |
| T14 | T14.1–T14.4 |
| T15 | T15.1–T15.5 |
| T16 | T16.1–T16.6 |
| T17 | T17.1–T17.5 |
| T18 | T18.1–T18.6 |

## Trạng thái tài liệu

| Tài liệu | Trạng thái | Ghi chú |
|---|---|---|
| `docs/system/` | ✅ 2026-12-08 | Mô tả thiết kế hiện tại + kiểm kê nguồn |
| `docs/plan/` | ✅ 2026-12-08 | Kế hoạch chi tiết |
| `docs/ai/` | ✅ 2026-12-08 | Profile + index |
| `docs/codexminimal/` | ✅ 2026-12-08 | Phase plan + tracker |
| `ticketing-poc-docs/` | 📌 Nguồn gốc | Không sửa |
