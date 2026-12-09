# 04. Quy ước API

Đặc tả chuẩn: `api-spec/openapi.yaml`. Tiền tố `/api/v1`, JSON, thời gian RFC 3339 UTC. `GET /healthz` (sống) và `GET /readyz` (kết nối DB, Redis) nằm ngoài tiền tố và không công khai qua Caddy.

## Token (JWT HS256, khóa `JWT_SECRET`)
| typ | Claims | Hạn | Cấp khi |
|---|---|---|---|
| adm | sid, eid | 15 phút | Đến lượt trong hàng chờ |
| buyer | sub=email, sid, eid | 30 phút | OTP đúng |
| pay | oid | đến `expires_at` của đơn | `POST /orders/{id}/pay` |
| view | oid | đến `starts_at` + 7 ngày | Gửi email vé |
| staff | sub=staff_id, role | 12 giờ | Đăng nhập |

Server luôn kiểm tra `typ`. Đơn chỉ đọc/sửa được bởi đúng email trong token; sai chủ trả 404.

## Mã lỗi
| HTTP | code | Khi nào | Thông điệp hiển thị |
|---|---|---|---|
| 400 | VALIDATION | Dữ liệu sai | Thông tin chưa hợp lệ. |
| 401 | UNAUTHORIZED | Thiếu hoặc sai token | Phiên đã hết, vui lòng xác thực lại. |
| 403 | NOT_ADMITTED | Thiếu token hàng chờ | Bạn chưa đến lượt. |
| 403 | SALE_NOT_OPEN | Trước giờ mở bán | Chưa đến giờ mở bán. |
| 404 | NOT_FOUND | | Không tìm thấy. |
| 409 | SEAT_UNAVAILABLE | Ghế đã bị lấy; `details.seat_ids` | Ghế bạn chọn vừa có người giữ. |
| 409 | SOLD_OUT | Khu đứng không đủ số lượng | Khu này không còn đủ vé. |
| 409 | QUOTA_EXCEEDED | Vượt 4 vé | Mỗi email mua tối đa 4 vé. |
| 409 | ORDER_NOT_PENDING | Hủy/trả đơn không còn pending | Đơn không còn hiệu lực. |
| 422 | IDEMPOTENCY_MISMATCH | Cùng key, khác nội dung | Yêu cầu bị trùng, vui lòng thử lại. |
| 400 | OTP_INVALID | Sai hoặc hết hạn | Mã không đúng hoặc đã hết hạn. |
| 429 | RATE_LIMITED | Kèm `Retry-After` | Bạn thao tác quá nhanh. |
| 503 | SERVICE_UNAVAILABLE | DB/Redis lỗi, hết pool | Hệ thống đang bận, thử lại sau. |

## Rate limit (Redis, cửa sổ cố định)
| Endpoint | Giới hạn |
|---|---|
| `/queue/join` | 10/phút/IP |
| `/queue/status` | 30/phút/sid |
| `/auth/otp` | 1/60 giây/email, 5/giờ/email, 20/giờ/IP |
| `/auth/verify` | 5 lần sai/mã |
| `/orders` (POST) | 10/phút/email |
| `/staff/login` | 5/phút/IP |

Giới hạn theo IP được nới qua cấu hình vì nhiều người mua có thể chung một IP (mạng di động).
