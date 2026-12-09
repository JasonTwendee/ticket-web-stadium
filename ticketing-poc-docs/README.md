# Bộ tài liệu triển khai POC bán vé online

Giải nén vào thư mục gốc của một repo git trống rồi giao cho coding agent. `AGENTS.md` là file agent đọc đầu tiên (`CLAUDE.md` trỏ tới nó).

| File | Nội dung |
|---|---|
| `AGENTS.md` | Stack, cấu trúc, lệnh, luật code, điều cấm |
| `docs/01-requirements.md` | Luật nghiệp vụ, user story, yêu cầu phi chức năng |
| `docs/02-architecture.md` | Thành phần, quyết định kiến trúc, xử lý sự cố |
| `docs/03-database.md` + `db/migrations/0001_init.sql` | Schema, bất biến, dữ liệu mẫu |
| `docs/04-api.md` + `api-spec/openapi.yaml` | API, token, mã lỗi, rate limit |
| `docs/05-flows.md` | Giữ chỗ, nhả chỗ, thanh toán, hàng chờ, QR, outbox |
| `docs/06-frontend.md` | Route và màn hình |
| `docs/07-security.md` | Checklist bảo mật |
| `docs/08-infra.md` + `infra/` | Docker Compose, Caddy, biến môi trường |
| `docs/09-testing.md` | Test case và kịch bản tải |
| `docs/10-tasks.md` | 18 task theo thứ tự |
| `docs/11-assumptions.md` | Giả định và việc cần người quyết |

## Câu lệnh giao việc cho agent
> Đọc AGENTS.md, docs/10-tasks.md và docs/11-assumptions.md. Thực hiện task T01. Khi xong, chạy lệnh kiểm tra, báo kết quả và dừng lại.

Giao từng task một, xem kết quả rồi mới giao tiếp. Tự review kỹ T07 (giữ chỗ) và T09 (thanh toán).
