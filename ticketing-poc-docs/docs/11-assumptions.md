# 11. Giả định và việc cần người quyết

## Giả định đang dùng (agent cứ làm theo)
| Mã | Giả định | Nếu đổi thì ảnh hưởng |
|---|---|---|
| A-01 | 1 sự kiện, 1 BTC, BTC thu tiền | schema, trang quản trị |
| A-02 | Sơ đồ khu, số ghế, giá là dữ liệu giả | seed, sơ đồ SVG |
| A-03 | Thanh toán giả lập | module payment |
| A-04 | Giới hạn 4 vé theo email, chưa theo số điện thoại | `purchase_quota` |
| A-05 | Một đơn chỉ một khu | API, giao diện |
| A-06 | Số điện thoại thu nhưng không xác thực | |
| A-07 | Chỉ tiếng Việt | |
| A-08 | Soát vé cần mạng | kiến trúc tại sân |

## Cần người cung cấp
| Việc | Cần trước task | Khi chưa có |
|---|---|---|
| Repo git và quyền cho agent | T01 | không bắt đầu được |
| Tài khoản SMTP miễn phí, tên miền gửi | demo | dùng Mailpit |
| Máy chủ 8 vCPU/16 GB, tên miền | T17 | chạy local, không kết luận NFR |
| Máy riêng chạy k6 | T17 | như trên |
| Sơ đồ khu và giá thật | demo | dữ liệu giả |
| Người review T07, T09 | T07 | agent dừng chờ review |
