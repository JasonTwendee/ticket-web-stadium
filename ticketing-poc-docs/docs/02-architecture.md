# 02. Kiến trúc

```mermaid
flowchart TD
  B[Trình duyệt] --> C[Caddy: HTTPS]
  C -->|"/*"| W[Next.js]
  C -->|"/api/*"| S[Rust server]
  S --> P[(PostgreSQL)]
  S --> R[(Redis)]
  K[Rust worker] --> P
  K --> R
  K --> M[SMTP]
  S -->|chỉ email OTP| M
```

## Trách nhiệm
| Thành phần | Làm | Không làm |
|---|---|---|
| Next.js | Giao diện, cache trang sự kiện | Không truy cập DB, không chứa luật nghiệp vụ |
| server | API, xác thực, giữ chỗ, webhook, soát vé | Không chạy job định kỳ |
| worker | Admit hàng chờ, nhả ghế, gửi outbox | Không mở cổng HTTP công khai |
| PostgreSQL | Nguồn sự thật: ghế, đơn, vé, hạn mức | |
| Redis | Hàng chờ, OTP, rate limit, cache sơ đồ 2 giây | Không quyết định ghế đã bán |

## Quyết định kiến trúc
| Mã | Quyết định | Lý do | Xem lại khi |
|---|---|---|---|
| ADR-01 | Modular monolith, 2 tiến trình | Đội nhỏ, 1 sự kiện | Cần scale riêng từng phần |
| ADR-02 | Giữ ghế bằng row lock trong PostgreSQL | Một nguồn sự thật, không phải đồng bộ hai nơi | Test tải không đạt NFR-02 |
| ADR-03 | Mỗi chỗ (cả vé đứng) là một dòng `inventory` | Một cơ chế chống bán trùng; tránh một dòng đếm bị tranh chấp | |
| ADR-04 | Token trong header, không dùng cookie | Không cần chống CSRF | Có đăng nhập tài khoản lâu dài |
| ADR-05 | Outbox trong PostgreSQL | Không mất email khi tiến trình chết | Khối lượng email rất lớn |
| ADR-06 | Polling thay WebSocket cho hàng chờ | Đơn giản, chịu lỗi tốt | Cần cập nhật tức thời |

## Khi một thành phần chết
| Thành phần | Ảnh hưởng | Phục hồi |
|---|---|---|
| Redis | Không vào hàng chờ, không gửi OTP; API trả 503 `SERVICE_UNAVAILABLE`. Người đã có token vẫn mua được (rate limit bỏ qua, có log cảnh báo) | AOF `everysec`; mất dữ liệu thì client tự join lại |
| worker | Ghế chưa được nhả, email chậm, hàng chờ đứng | `restart: always`; mọi job chạy lại an toàn |
| server | Gián đoạn | `restart: always`; transaction dở tự rollback |
| SMTP | Email nằm trong outbox | Retry có backoff |
