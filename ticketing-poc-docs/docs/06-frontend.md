# 06. Frontend

## Route
| Route | Màn hình | Rendering |
|---|---|---|
| `/` | Trang sự kiện, đếm ngược, nút Mua vé | Server, revalidate 5 giây |
| `/queue` | Phòng chờ | Client |
| `/verify` | Email + OTP | Client |
| `/seats` | Chọn khu | Client |
| `/seats/[zoneId]` | Chọn ghế hoặc số lượng, nhập số điện thoại | Client |
| `/checkout/[orderId]` | Tóm tắt, đếm ngược, Thanh toán, Hủy | Client |
| `/mock-gateway` | 4 nút kết quả | Client |
| `/tickets/[orderId]` | Danh sách vé + QR | Client |
| `/staff/login`, `/staff/scan`, `/staff/stats` | Nội bộ | Client |

Chỉ một sự kiện: `NEXT_PUBLIC_EVENT_ID`. Seed tạo sự kiện với đúng id này (`EVENT_ID`).
Khi render phía server, gọi API qua `INTERNAL_API_URL`.

## Trạng thái phiên
`sessionStorage`: `sid`, `admissionToken`, `buyerToken`, `idempotencyKey`. Token view đọc từ `location.hash` rồi xóa khỏi thanh địa chỉ và lưu `sessionStorage`.
- Thiếu `admissionToken` ở trang cần mua → về `/queue`.
- `401` → `/verify`; `403 NOT_ADMITTED` → `/queue`.
- Sinh `idempotencyKey` mới mỗi khi lựa chọn thay đổi; bấm lại cùng lựa chọn dùng key cũ.

## Chi tiết màn hình
**Phòng chờ:** vị trí hiện tại, câu "Đừng đóng trang này", tự chuyển khi `admitted`. Poll theo `poll_after_ms`; lỗi mạng thì backoff 5, 10, 20 giây. Tab ẩn vẫn poll (server bỏ chỗ sau 60 giây không poll).

**Chọn khu:** SVG sơ đồ giản lược tự vẽ gồm 4 khán đài bao quanh mặt sân có VIP (gần sân khấu) và GA. Dưới sơ đồ là danh sách khu: giá, còn lại; khu hết vé bị mờ.

**Chọn ghế:** lưới ghế bằng `<canvas>` (khu lớn nhất 10.000 ghế), cuộn và phóng to được, tối đa 4 ghế. Màu và ký hiệu phân biệt: trống, đang chọn, không còn. Có ô nhập hàng + số ghế cho người không dùng được canvas. Tải lại sơ đồ mỗi 10 giây.

**Checkout:** đồng hồ = `expires_at - server_time` đo bằng `performance.now()`, không dùng giờ máy khách. Hết giờ: khóa nút, báo "Hết thời gian giữ chỗ", nút chọn lại.
Sau cổng giả lập, trang poll `GET /orders/{id}` mỗi 2 giây đến khi khác `pending` hoặc quá 30 giây.

**Vé:** mỗi vé một thẻ; trước `qr_reveal_at` hiển thị thời điểm mở QR. Vé `used` làm mờ QR.

**Soát vé:** camera sau, thư viện đọc QR phía client; chọn cổng một lần. Kết quả toàn màn hình 2 giây, xanh/đỏ kèm chữ và âm báo. Không quét lại cùng mã trong 3 giây. Camera cần HTTPS. Có ô dán mã thủ công để test.

**Doanh số:** thẻ tổng + bảng theo khu, làm mới 5 giây.

## Chất lượng
- Responsive từ 360 px, nút tối thiểu 44 px, đủ tương phản, dùng được bằng bàn phím.
- Mọi lời gọi API qua một client có kiểu, sinh từ `openapi.yaml` (`openapi-typescript`).
- Thông điệp lỗi lấy theo bảng mã trong `docs/04-api.md`.
- Mỗi màn hình có đủ trạng thái đang tải, lỗi, rỗng.
- Số tiền định dạng `vi-VN`, ví dụ `2.500.000 ₫`.
