# AGENTS.md: quy tắc cho coding agent

Dự án: POC nền tảng bán vé online, 1 sự kiện, 50.000 vé, Next.js + Rust. Mục tiêu số một: **không bao giờ bán trùng ghế**. Mục tiêu số hai: chịu tải khi mở bán.

## Đọc trước khi code
| Khi làm | Đọc |
|---|---|
| Bất kỳ task nào | `docs/10-tasks.md`, `docs/11-assumptions.md` |
| Nghiệp vụ | `docs/01-requirements.md`, `docs/05-flows.md` |
| Cơ sở dữ liệu | `db/migrations/0001_init.sql`, `docs/03-database.md` |
| API | `api-spec/openapi.yaml`, `docs/04-api.md` |
| Giao diện | `docs/06-frontend.md` |
| Hạ tầng, bảo mật, test | `docs/07-security.md`, `docs/08-infra.md`, `docs/09-testing.md` |

Thứ tự ưu tiên khi tài liệu mâu thuẫn: migration SQL > openapi.yaml > 05-flows > 01-requirements > còn lại. Báo lại mâu thuẫn, không tự lờ đi.

## Stack bắt buộc
- Rust stable, Tokio, Axum 0.8, SQLx, redis (async), serde, tracing, lettre, ed25519-dalek, jsonwebtoken, argon2, thiserror.
- Next.js 16.x (bản vá mới nhất), App Router, TypeScript strict, Tailwind CSS, pnpm.
- PostgreSQL 17, Redis 7, Caddy 2, Mailpit, Docker Compose, k6.
- Khóa phiên bản bằng `Cargo.lock` và `pnpm-lock.yaml`. Thêm thư viện mới phải ghi lý do trong mô tả PR.

## Cấu trúc repo
```
web/                  Next.js
api/
  crates/domain/      kiểu dữ liệu, luật nghiệp vụ, không phụ thuộc HTTP
  crates/server/      Axum: routes, middleware, subcommand migrate và seed
  crates/worker/      nhả ghế, outbox, admit hàng chờ
db/migrations/
api-spec/openapi.yaml
infra/                docker-compose.yml, Caddyfile, .env.example
loadtest/             kịch bản k6
docs/
```
Bộ tài liệu này đã đặt sẵn file theo cấu trúc trên. `server` và `worker` dùng chung code truy cập dữ liệu (đặt trong `domain` dưới module `repo`).

## Lệnh chuẩn (tạo ở task T01, giữ luôn chạy được)
```
make up        # docker compose up --build
make migrate   # server migrate
make seed      # server seed (50.000 vé + tài khoản staff)
make test      # cargo test + pnpm test
make lint      # cargo fmt --check, cargo clippy -D warnings, pnpm lint, tsc --noEmit
make e2e       # Playwright trên môi trường compose
make load S=<scenario>
```

## Luật code
1. Không `unwrap()`/`expect()` trong đường xử lý request. Lỗi đi qua một kiểu `AppError`, ánh xạ sang mã lỗi trong `docs/04-api.md`.
2. Mọi thay đổi trạng thái ghế, đơn, vé, hạn mức nằm trong **một** transaction. Không gọi mạng (email, Redis, HTTP) khi đang mở transaction.
3. SQL dùng tham số, không nối chuỗi. Dùng macro `sqlx::query!` và commit thư mục `.sqlx` (`cargo sqlx prepare`).
4. Giá tiền là số nguyên VND (`i64`/`BIGINT`). Server tự tính tổng, không tin giá từ client.
5. Thời gian lưu `TIMESTAMPTZ` (UTC), hiển thị `Asia/Ho_Chi_Minh`. Hạn giữ chỗ tính theo đồng hồ của database.
6. Không log OTP, token, mật khẩu, payload QR. Email và số điện thoại phải che khi log.
7. Không sửa migration đã merge. Thay đổi schema bằng file migration mới.
8. Mọi giá trị cấu hình đọc từ biến môi trường trong `infra/.env.example`.
9. Chữ hiển thị cho người dùng là tiếng Việt; tên biến, comment, commit là tiếng Anh.

## Quy trình mỗi task
1. Làm đúng một task trong `docs/10-tasks.md`, theo thứ tự phụ thuộc.
2. Viết test cho tiêu chí nghiệm thu trước hoặc cùng lúc với code.
3. Chạy `make lint test`. Test tranh chấp phải chạy trên PostgreSQL thật, không mock.
4. Đánh dấu task xong và ghi 2-3 dòng: đã làm gì, còn gì, quyết định nào phát sinh.

## Không được tự ý làm
- Đổi stack, tách microservice, thêm message broker.
- Chuyển nguồn sự thật của ghế sang Redis.
- Nới lỏng hoặc xóa test để qua CI.
- Tích hợp cổng thanh toán thật, gửi email hàng loạt, dùng dữ liệu khách hàng thật.
- Deploy lên server hoặc đưa secret vào repo khi chưa được yêu cầu.

Dừng lại và hỏi khi: tiêu chí nghiệm thu không thể đạt như mô tả, cần đổi schema theo hướng phá vỡ dữ liệu, hoặc cần quyền truy cập/tài khoản bên ngoài.
