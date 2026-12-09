# Tài liệu hệ thống

Bộ tài liệu mô tả hệ thống POC bán vé tại thời điểm **2026-12-08**. Đây là nguồn đọc chính cho người và agent trước khi code.

| File | Đọc khi |
|---|---|
| [`00-overview.md`](00-overview.md) | Cần bức tranh tổng thể, trạng thái, phạm vi, thuật ngữ |
| [`01-architecture.md`](01-architecture.md) | Cần hiểu container, ranh giới, ADR, failure modes |
| [`02-domain-model.md`](02-domain-model.md) | Cần luật nghiệp vụ, trạng thái, bất biến |
| [`03-data-model.md`](03-data-model.md) | Cần schema, seed, truy vấn, migration |
| [`04-api-contracts.md`](04-api-contracts.md) | Cần endpoint, token, lỗi, rate limit |
| [`05-backend-rust.md`](05-backend-rust.md) | Làm backend Rust |
| [`06-frontend-nextjs.md`](06-frontend-nextjs.md) | Làm frontend Next.js |
| [`07-runtime-flows.md`](07-runtime-flows.md) | Cần sequence/transaction chính xác |
| [`08-infrastructure.md`](08-infrastructure.md) | Dựng compose, Dockerfile, CI, deploy |
| [`09-security.md`](09-security.md) | Làm auth, webhook, QR, rate limit, checklist |
| [`10-testing.md`](10-testing.md) | Viết test, chạy load, CI gates |
| [`11-operations.md`](11-operations.md) | Vận hành, alert, runbook, demo |
| [`12-traceability.md`](12-traceability.md) | Truy vết yêu cầu → test → task, mâu thuẫn |
| [`13-source-inventory.md`](13-source-inventory.md) | Kiểm kê chính xác những gì đang có/chưa có |

## Nguồn gốc

Các tài liệu này được hợp nhất từ `ticketing-poc-docs/` (docs 01–11, migration, OpenAPI, infra). Đặc tả gốc được giữ nguyên để truy vết; khi mâu thuẫn, xem thứ tự ưu tiên trong `AGENTS.md`.

## Quy ước trạng thái

- **Hiện tại:** mô tả những gì đã có trong repo.
- **Thiết kế:** mô tả hệ thống đích; code đã có, trạng thái verify xem tracker.
- **Đề xuất:** quyết định chưa chốt; xem `12-traceability.md`.
