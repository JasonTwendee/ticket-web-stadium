# 01. Yêu cầu sản phẩm (POC)

## Vai trò
| Vai trò | Làm được |
|---|---|
| Người mua | Xếp hàng, xác thực email, chọn vé, thanh toán giả lập, xem vé QR |
| Soát vé (`gate`) | Đăng nhập, quét QR |
| BTC (`admin`) | Đăng nhập, xem doanh số, quét QR |

## Phạm vi
Có: 1 sự kiện, khu ghế ngồi và khu đứng, giữ chỗ, hàng chờ, thanh toán giả lập, vé QR qua email, soát vé online, trang doanh số.
Không: hoàn tiền tự động, chuyển nhượng vé, SMS, hóa đơn điện tử, quét offline, quản trị tạo sự kiện, app, Tammi.

## Luật nghiệp vụ
| Mã | Luật |
|---|---|
| BR-01 | Một chỗ chỉ thuộc tối đa một vé còn hiệu lực. |
| BR-02 | Giữ chỗ 10 phút kể từ lúc tạo đơn. Không gia hạn. |
| BR-03 | Tối đa 4 vé mỗi email đã xác thực cho một sự kiện, tính cả vé đang giữ và đã mua. Email chuẩn hóa: trim, chữ thường. |
| BR-04 | Một đơn gồm 1-4 vé của **một** khu. |
| BR-05 | Chỉ tạo đơn khi `now >= sale_opens_at`, có token hàng chờ và token người mua hợp lệ. |
| BR-06 | Khu đứng: chọn số lượng, hệ thống tự cấp chỗ. Khu ngồi: chọn đúng ghế. |
| BR-07 | Đơn giữ chỗ là tất cả hoặc không: thiếu một ghế thì không giữ ghế nào. |
| BR-08 | Thanh toán lỗi: đơn vẫn `pending`, được thử lại đến khi hết hạn. |
| BR-09 | Tiền về sau khi đơn hết hạn hoặc bị hủy: cấp lại nếu chỗ còn trống và còn hạn mức, nếu không thì `needs_refund`. |
| BR-10 | QR chỉ hiển thị từ `qr_reveal_at`. Email chứa liên kết xem vé, không chứa ảnh QR. |
| BR-11 | Mỗi vé chỉ được chấp nhận qua cổng một lần. |
| BR-12 | Giá lấy từ database tại thời điểm giữ chỗ và lưu vào `order_items`. |

## User story và tiêu chí nghiệm thu

**US-01 Xếp hàng.** Là người mua, tôi muốn biết vị trí của mình để yên tâm chờ.
- Cho biết vị trí trong hàng, cập nhật khoảng mỗi 5 giây.
- Tải lại trang không mất chỗ (cùng `sid`).
- Đến lượt thì tự chuyển sang bước xác thực.

**US-02 Xác thực email.**
- OTP 6 số, hạn 5 phút, sai tối đa 5 lần, gửi lại sau 60 giây.
- Đúng OTP thì nhận token người mua hạn 30 phút.

**US-03 Chọn vé.**
- Thấy sơ đồ khu, giá, tình trạng còn/hết.
- Ghế đã giữ hoặc bán không bấm được.
- Khi ghế vừa bị người khác lấy: báo rõ, tải lại sơ đồ, giữ nguyên lựa chọn còn hợp lệ.

**US-04 Thanh toán.**
- Thấy đồng hồ đếm ngược theo `expires_at` của server.
- Cổng giả lập có 4 lựa chọn: thành công, thất bại, thành công trễ (chọn số giây), gửi lặp.
- Được hủy đơn để trả ghế ngay.

**US-05 Nhận vé.**
- Nhận email trong vòng 1 phút sau khi thanh toán (điều kiện: nhà cung cấp email hoạt động).
- Xem lại vé từ liên kết trong email mà không cần OTP lại.

**US-06 Soát vé.**
- Quét bằng camera điện thoại, màn hình xanh (hợp lệ) hoặc đỏ (kèm lý do), có âm báo.
- Quét lần hai hiển thị thời điểm và cổng của lần đầu.

**US-07 Doanh số.**
- Tổng doanh thu, vé đã bán, đang giữ, còn lại, đã check-in, theo từng khu; số đơn `needs_refund`. Tự làm mới 5 giây.

## Yêu cầu phi chức năng
| Mã | Yêu cầu |
|---|---|
| NFR-01 | 10.000 người dùng ảo trong hàng chờ trên 1 máy 8 vCPU, 16 GB. |
| NFR-02 | `POST /orders` đạt 100 request/giây, p95 < 500 ms. |
| NFR-03 | Lỗi 5xx < 0,5% khi test tải. |
| NFR-04 | Ghế quá hạn được nhả trong 30 giây. |
| NFR-05 | `POST /checkin` p95 < 500 ms. |
| NFR-06 | Khởi động lại bất kỳ tiến trình nào không gây bán trùng. |
| NFR-07 | Dùng được trên màn hình 360 px; Chrome và Safari bản mới. |
