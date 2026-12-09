# Tài liệu hệ thống — POC bán vé online

Bộ tài liệu này mô tả **hệ thống hiện tại** (tính đến 2026-12-08) và cách nó sẽ được triển khai. Nó không thay thế đặc tả gốc trong `ticketing-poc-docs/`; nó hợp nhất, chuẩn hóa và bổ sung phần còn thiếu để agent/đội ngũ có thể thi công.

## Trạng thái thật của repo

**Repo hiện đã có mã nguồn end-to-end.** Trạng thái chi tiết và phần chưa verify nằm ở tracker; không được giả định mọi AC đã đạt.

| Hạng mục | Trạng thái | Bằng chứng / ghi chú |
|---|---|---|
| Đặc tả nghiệp vụ | ✅ Đã có | `ticketing-poc-docs/docs/01-requirements.md` |
| Kiến trúc | ✅ Đã có | `ticketing-poc-docs/docs/02-architecture.md` |
| Schema PostgreSQL | ✅ Đã có | `db/migrations/0001_init.sql`, `0002_multi_tenant_events.sql` |
| OpenAPI | ✅ Đã đồng bộ multi-event | `api-spec/openapi.yaml`; đặc tả gốc vẫn ở `ticketing-poc-docs/` |
| Frontend Next.js | ✅ Đã triển khai | `web/` — App Router, pages, canvas, QR, staff |
| Backend Rust | ✅ Đã triển khai | `api/` — domain/server/worker, routes, jobs |
| Docker Compose + Caddy + `.env.example` | ✅ Đã triển khai | `infra/`; full stack đã verify qua Caddy |
| Dockerfile, Makefile, CI | ✅ Đã có | `api/Dockerfile`, `web/Dockerfile`, `Makefile`, `.github/workflows/ci.yml` (CI chưa chạy remote) |
| Migration runner / seed | ✅ Đã có | `server migrate`, `server seed`; tenant Mỹ Đình, 3 sự kiện, flagship 50.000 vé |
| Test harness, k6 | ⚠️ Một phần | cargo test + Playwright đã chạy; k6 scripts có, chưa chạy trên máy đích |
| Git repo | ✅ Đã khởi tạo | Chưa commit theo yêu cầu |
| Tài liệu hệ thống + plan | ✅ Đã có | `docs/system/`, `docs/plan/`, tracker |

## Phạm vi POC

| Có trong POC | Để sau |
|---|---|
| 1 tenant, nhiều sự kiện; khu ghế ngồi + khu đứng GA/VIP | Nhiều tenant thật, giá theo đợt, mã giảm giá |
| Giữ chỗ 10 phút, tối đa 4 vé/email | Chống đầu cơ nâng cao, vé định danh |
| Hàng chờ ảo đơn giản | CDN, chống bot chuyên dụng |
| Cổng thanh toán giả lập (thành công, lỗi, trễ, lặp) | Cổng thật, hoàn tiền tự động |
| Email + OTP qua email; QR Ed25519 | SMS, hóa đơn điện tử |
| Soát vé online bằng camera | Quét offline, máy chủ tại sân, cổng xoay |
| Trang doanh số + quản lý sự kiện cơ bản | Quản trị đầy đủ, phân quyền |
| Dữ liệu giả | Chuyển nhượng vé, app Tammi |

## Tiêu chí thành công

| Mã | Tiêu chí | Ngưỡng |
|---|---|---|
| NFR-01 | Người trong hàng chờ cùng lúc | 10.000 VU trên 1 máy 8 vCPU/16 GB |
| NFR-02 | `POST /orders` | 100 req/s, p95 < 500 ms |
| NFR-03 | Lỗi 5xx khi test tải | < 0,5% |
| NFR-04 | Nhả ghế quá hạn | Trong 30 giây sau hạn |
| NFR-05 | `POST /checkin` | p95 < 500 ms |
| NFR-06 | Restart tiến trình bất kỳ | Không bán trùng |
| NFR-07 | Thiết bị | 360 px; Chrome/Safari bản mới |
| — | Ghế bán trùng | 0, ở mọi bài test |
| — | Tồn kho seed | 50.000 vé flagship + 2 sự kiện demo |
| — | Quét lần hai | Bị từ chối |

## Vai trò

| Vai trò | Quyền chính |
|---|---|
| Người mua | Xếp hàng, OTP email, chọn vé, thanh toán giả lập, xem QR |
| Soát vé (`gate`) | Đăng nhập, quét QR |
| BTC (`admin`) | Đăng nhập, xem doanh số, quét QR |

## Ngữ cảnh hệ thống

```mermaid
flowchart LR
  U[Người mua] -->|HTTPS| C[Caddy]
  S[Staff gate/admin] -->|HTTPS| C
  C -->|/*| W[Next.js]
  C -->|/api/*| A[Rust server]
  A --> P[(PostgreSQL 17)]
  A --> R[(Redis 7)]
  A -->|OTP| M[SMTP / Mailpit]
  K[Rust worker] --> P
  K --> R
  K -->|vé, needs_refund| M
  T[k6 từ máy khác] -->|HTTP| C
```

## Các con số cần nhớ

| Tham số | Giá trị | Nguồn |
|---|---|---|
| Tồn kho | 50.000 vé (4 khu ngồi 38.000 + 2 khu đứng 12.000) | `03-database.md` |
| Giữ chỗ | 10 phút, không gia hạn | BR-02 |
| Hạn mức | 4 vé/email/sự kiện | BR-03 |
| Đơn | 1–4 vé, một khu | BR-04 |
| Token admission | 15 phút | `04-api.md` |
| Token buyer | 30 phút | `04-api.md` |
| Token staff | 12 giờ | `04-api.md` |
| OTP | 6 số, 5 phút, sai 5 lần, resend 60 s | US-02 |
| Hàng chờ | poll 5 s ± 1 s; stale 60 s; admit mỗi giây | `05-flows.md` |
| Nhả ghế | worker mỗi 10 s | `05-flows.md` |
| Outbox | worker mỗi 2 s, tối đa 10 lần | `05-flows.md` |
| QR | `T1.` + b64url(payload) + b64url(Ed25519) | `05-flows.md` |
| Webhook | HMAC-SHA256, lệch tối đa 5 phút | `05-flows.md` |

## Cấu trúc tài liệu

| File | Nội dung |
|---|---|
| `00-overview.md` | Trạng thái, phạm vi, tiêu chí, ngữ cảnh, thuật ngữ |
| `01-architecture.md` | Container, thành phần, ADR, failure modes |
| `02-domain-model.md` | Thực thể, trạng thái, luật, bất biến |
| `03-data-model.md` | Schema, migration, seed, truy vấn, retention |
| `04-api-contracts.md` | Token, endpoint, lỗi, rate limit, OpenAPI |
| `05-backend-rust.md` | Workspace, module, pattern Rust |
| `06-frontend-nextjs.md` | Route, component, state, QR, a11y |
| `07-runtime-flows.md` | Luồng chạy + sequence + race |
| `08-infrastructure.md` | Compose, Caddy, env, CI, backup |
| `09-security.md` | Threat model, kiểm soát, checklist |
| `10-testing.md` | Unit/integration/e2e/load, IT matrix |
| `11-operations.md` | SLO, metrics, alert, runbook |
| `12-traceability.md` | Truy vết yêu cầu → test → task, mâu thuẫn |

## Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Chỗ (`inventory`) | Một dòng ghế/vé đứng; đơn vị chống bán trùng |
| Giữ chỗ (`hold`) | `inventory.status = held` gắn với đơn `pending` |
| Hạn mức (`purchase_quota`) | Số vé một email đã giữ + đã mua cho sự kiện |
| Admission token | JWT `typ=adm` cấp khi đến lượt hàng chờ |
| Buyer token | JWT `typ=buyer` cấp sau OTP |
| Pay token | JWT `typ=pay` gắn một đơn, dùng cho cổng giả lập |
| View token | JWT `typ=view` gắn một đơn, dùng xem vé từ email |
| Staff token | JWT `typ=staff` cho gate/admin |
| FULFIL | Chuyển held → sold, tạo ticket, đơn paid |
| RECLAIM | Cấp lại chỗ khi tiền về trễ |
| Outbox | Hàng đợi email bền trong PostgreSQL |
| Invariant I1–I5 | 5 truy vấn phải trả 0 dòng sau mọi test |

## Khoảng trống và quyết định cần chốt

Xem đầy đủ ở `12-traceability.md` và `docs/plan/09-decisions-and-risks.md`. Trạng thái hiện tại:

1. **CI** đã có GitHub Actions; chưa chạy remote.
2. **QR scanner** đã dùng `@zxing/browser`, có fallback nhập tay.
3. **UUIDv7** đã dùng cho ID mới.
4. **OpenAPI** vẫn thiếu mô tả response lỗi/role chi tiết; cần đồng bộ sau POC.
5. **CSP/HSTS/nosniff/referrer** đã cấu hình trong `infra/Caddyfile`.
6. **`purchase_quota`** giữ dòng quantity = 0 sau khi nhả.
7. **Thời gian** dùng `chrono` + SQLx feature `chrono`.
8. **Còn chờ:** k6/NFR trên máy đích, human review T07/T09, backup/restore, demo.
