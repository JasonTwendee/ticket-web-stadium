# 01. Kiến trúc

## Nguyên tắc

1. **PostgreSQL là nguồn sự thật duy nhất** của ghế, đơn, vé, hạn mức. Redis không quyết định ghế đã bán.
2. **Một giao dịch cho một thay đổi trạng thái nghiệp vụ.** Không gọi mạng trong transaction.
3. **Modular monolith, hai tiến trình.** `server` phục vụ HTTP; `worker` chạy job. Cùng image, cùng crate `domain`.
4. **Idempotent ở mọi biên.** `Idempotency-Key`, `provider_txn_id`, outbox, job `SKIP LOCKED`.
5. **Đơn giản trước, tối ưu sau.** Chỉ chuyển giữ chỗ sang Redis nếu test tải chứng minh PostgreSQL không đạt NFR-02 (ADR-02).

## Sơ đồ container

```mermaid
flowchart TB
  subgraph Internet
    B[Trình duyệt]
    P[Điện thoại soát vé]
    L[k6 - máy khác]
  end

  subgraph Host["Một máy chủ Docker"]
    C[Caddy :80/:443]
    W["web (Next.js :3000)"]
    S["server (Axum :8080)"]
    K["worker (không mở port)"]
    DB[(PostgreSQL 17 :5432)]
    RD[(Redis 7 :6379)]
    MP["Mailpit :8025 (127.0.0.1)"]
  end

  B --> C
  P --> C
  L --> C
  C -->|/*| W
  C -->|/api/*| S
  W -->|INTERNAL_API_URL| S
  S --> DB
  S --> RD
  S -->|OTP| MP
  K --> DB
  K --> RD
  K -->|vé / needs_refund| MP
```

## Trách nhiệm thành phần

| Thành phần | Làm | Không làm |
|---|---|---|
| Next.js | Giao diện, cache trang sự kiện, QR scanner client | Không truy cập DB, không chứa luật nghiệp vụ |
| `server` | REST API, auth, giữ chỗ, webhook, soát vé, thống kê, migrate/seed | Không chạy job định kỳ |
| `worker` | Admit hàng chờ, nhả ghế hết hạn, gửi outbox | Không mở HTTP công khai |
| PostgreSQL | Ghế, đơn, vé, hạn mức, payment, outbox, checkin | Không xử lý HTTP |
| Redis | Hàng chờ, OTP, rate limit, cache sơ đồ 2 s | Không quyết định ghế đã bán |
| Caddy | TLS, route, header bảo mật, `X-Real-IP` | Không chứa logic |
| Mailpit / SMTP | Nhận email dev/demo | Không phải nguồn sự thật |

## Mô hình tiến trình

### `server`
- Một process Tokio multi-thread.
- Khởi động: load config → validate secret → kết nối PG pool + Redis → build router → bind `0.0.0.0:8080` → graceful shutdown `SIGTERM`.
- Subcommand: `serve` (mặc định), `migrate`, `seed`.
- Không chạy job định kỳ. Không giữ state nghiệp vụ trong RAM (trừ mock gateway delay task, chấp nhận mất khi restart).

### `worker`
- Một process Tokio multi-thread.
- Ba loop độc lập: admit hàng chờ (1 s), nhả ghế (10 s), outbox (2 s).
- Mỗi loop dùng `tokio::time::interval` + `MissedTickBehavior::Skip`; job chạy tuần tự trong loop để tránh chồng lấn.
- Nhiều worker chạy song song vẫn an toàn nhờ `FOR UPDATE SKIP LOCKED` và Lua atomic.

### `web`
- Next.js standalone, Node runtime.
- Server Component gọi `INTERNAL_API_URL` (server-side); Client Component gọi same-origin `/api/v1` qua Caddy.
- Không giữ secret server-side ngoài env build/runtime.

## Ranh giới module (Rust)

```mermaid
flowchart LR
  D[domain]
  S[server] --> D
  K[worker] --> D
  D --> PG[(PostgreSQL)]
  D --> RD[(Redis)]
  S --> SMTP[SMTP]
  K --> SMTP
```

| Crate | Chứa | Không chứa |
|---|---|---|
| `domain` | Model, luật nghiệp vụ, `repo` (SQLx + Redis), QR crypto, lỗi `thiserror` | Axum, tower, HTTP, lettre, jsonwebtoken |
| `server` | Router, middleware, DTO, JWT, AppError, command migrate/seed | Job định kỳ |
| `worker` | Job loops, claim outbox, gửi email | Route HTTP công khai |

**Quy tắc phụ thuộc:** `server` và `worker` chỉ phụ thuộc `domain`; `domain` không phụ thuộc ngược. Không crate thứ tư nếu chưa được duyệt. Chi tiết ở `05-backend-rust.md`.

## Luồng dữ liệu chính

| Luồng | Ghi PG | Ghi Redis | Ghi ngoài |
|---|---|---|---|
| Join/status queue | — | ZSET/counter | — |
| OTP | — | hash OTP | SMTP trực tiếp |
| Giữ chỗ | quota, order, inventory, order_items | — | — |
| Hủy/hết hạn | inventory, quota, order | — | — |
| Webhook | payment, inventory, ticket, order, outbox | — | — |
| Gửi vé | outbox.sent_at | — | SMTP |
| Check-in | ticket, checkin | — | — |
| Stats | đọc | — | — |

## Quyết định kiến trúc (ADR)

| Mã | Quyết định | Lý do | Xem lại khi |
|---|---|---|---|
| ADR-01 | Modular monolith, 2 tiến trình | Đội nhỏ, 1 tenant/nhiều sự kiện, giảm vận hành | Cần scale riêng từng phần |
| ADR-02 | Giữ ghế bằng row lock PostgreSQL | Một nguồn sự thật, không đồng bộ hai nơi | Test tải không đạt NFR-02 |
| ADR-03 | Mỗi chỗ (cả vé đứng) là một dòng `inventory` | Một cơ chế chống trùng; tránh counter bị tranh chấp | — |
| ADR-04 | Token trong header, không cookie | Không cần CSRF; API thuần | Có đăng nhập tài khoản lâu dài |
| ADR-05 | Outbox trong PostgreSQL | Không mất email khi process chết | Khối lượng email rất lớn |
| ADR-06 | Polling thay WebSocket cho hàng chờ | Đơn giản, chịu lỗi | Cần cập nhật tức thời |
| ADR-07 (đề xuất) | UUIDv7 cho ID mới | Sortable, index locality, id sự kiện seed đã dạng v7 | Có lý do tương thích khác |
| ADR-08 (đề xuất) | OpenAPI là hợp đồng chuẩn; FE sinh type từ đó | Một nguồn contract, tránh lệch DTO | OpenAPI không đủ diễn đạt |
| ADR-09 (đề xuất) | Next.js feature-based modules | Dễ điều hướng, tách logic khỏi route | Repo nhỏ hơn đáng kể |
| ADR-10 (đề xuất) | Redis Lua cho queue/OTP/rate limit | Atomic, ít round-trip | Cần quan sát sâu hơn |

## Khi một thành phần chết

| Thành phần | Ảnh hưởng | Phục hồi |
|---|---|---|
| Redis | Không join queue, không OTP, không rate limit; API trả 503 cho luồng phụ thuộc. Người đã có token mua được (rate limit bỏ qua + log cảnh báo) | AOF `everysec`; client join lại |
| worker | Ghế chưa nhả, email chậm, queue đứng | `restart: always`; job chạy lại an toàn |
| server | Gián đoạn API | `restart: always`; transaction dở rollback |
| PostgreSQL | Toàn bộ mua vé/soát vé dừng; `/readyz` 503 | restart; backup/restore |
| SMTP | Email nằm outbox | retry backoff; đổi provider |
| Caddy | Không truy cập | restart; chứng chỉ tự cấp lại |
| Next.js | Không có giao diện; API vẫn gọi trực tiếp được | restart |

## Mở rộng sau POC

| Nút thắt | Hướng |
|---|---|
| PostgreSQL tranh chấp ghế | Tách DB, partition theo zone, hoặc cache giữ chỗ có kiểm soát |
| Queue 10k VU | CDN + bot protection; hạ tải polling |
| Email | Hàng đợi ngoài (SQS/RabbitMQ), provider chuyên dụng |
| Soát vé tại sân | Máy chủ local, QR offline, sync sau |
| Nhiều sự kiện | Thêm `event_id` vào mọi query, partition, admin UI |

## Ràng buộc kiến trúc

- Không thêm message broker, microservice, CDN trong POC.
- Không đổi nguồn sự thật của ghế sang Redis.
- Không gọi mạng trong transaction.
- Không tin `X-Forwarded-For`/`X-Real-IP` do client gửi; chỉ tin header Caddy đặt.
- Không lưu secret trong repo; `.env` bị gitignore.
- Mọi thay đổi schema phải qua migration mới; không sửa `0001_init.sql` sau khi merge.
