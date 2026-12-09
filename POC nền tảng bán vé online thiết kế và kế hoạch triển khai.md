# POC nền tảng bán vé online: thiết kế và kế hoạch triển khai

Dec 8, 2026 · @Hoan Do

POC cần chứng minh một điều: hệ thống Next.js + Rust bán được 50.000 vé dưới tải cao mà không bán trùng ghế. Đề xuất làm trong 6 tuần, chạy trên một máy chủ.

## Mục tiêu và phạm vi

| Hạng mục | Có trong POC | Để sau |
| --- | --- | --- |
| Bán vé | 1 sự kiện, khu ghế ngồi và khu đứng GA/VIP | Nhiều sự kiện, giá theo đợt, mã giảm giá |
| Giữ chỗ | Giữ 10 phút, tối đa 4 vé mỗi email (chưa có SMS nên chưa giới hạn theo số điện thoại) | Chống đầu cơ nâng cao, vé định danh |
| Hàng chờ | Hàng chờ ảo bản đơn giản | CDN và chống bot chuyên dụng |
| Thanh toán | Cổng giả lập (thành công, lỗi, trễ, báo lặp) | Cổng thật, hoàn tiền tự động |
| Gửi vé | Email gói miễn phí, OTP qua email | SMS, hóa đơn điện tử |
| Check-in | Quét QR bằng camera điện thoại, cần mạng | Máy chủ tại sân, quét offline, cổng xoay |
| Quản trị | Tạo dữ liệu bằng script, trang xem doanh số | Trang quản trị đầy đủ, phân quyền |
| Khác | Dữ liệu khách hàng giả | Chuyển nhượng vé, app Tammi |

### Tiêu chí thành công

Các con số là mức đề xuất cho một máy chủ, chưa phải quy mô mở bán thật.

| Tiêu chí | Ngưỡng đạt |
| --- | --- |
| Ghế bán trùng | 0, ở mọi bài test |
| Tồn kho nạp sẵn | 50.000 vé |
| Người trong hàng chờ cùng lúc | 10.000 người dùng ảo |
| Tạo đơn giữ chỗ | 100 đơn/giây, 95% dưới 500 ms |
| Tỷ lệ lỗi máy chủ khi test tải | Dưới 0,5% |
| Nhả ghế quá hạn | Trong vòng 30 giây sau khi hết hạn |
| Quét vé | 95% dưới 500 ms, quét lần hai bị từ chối |

## Kiến trúc hệ thống

POC dùng một ứng dụng Rust chia module, chạy thành hai tiến trình (API và worker) trên một máy chủ. Máy đề xuất: 8 vCPU, 16 GB RAM, ổ SSD 100 GB.

&#91;embedded content: kiến trúc POC trên một máy chủ\]

Trình duyệt gọi Next.js để lấy giao diện và gọi thẳng Rust API cho mọi thao tác mua vé.

| Lớp | Công nghệ | Lý do |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router), TypeScript | Trang sự kiện cache được, giảm tải máy chủ |
| Backend | Rust, Tokio, Axum 0.8 | Xử lý nhiều kết nối đồng thời, ít tốn RAM |
| Truy cập dữ liệu | SQLx | Kiểm tra câu SQL lúc biên dịch |
| Dữ liệu | PostgreSQL | Giao dịch chặt chẽ cho ghế và đơn |
| Hàng chờ, cache | Redis | Thao tác nhanh, chạy cùng máy chủ |
| Email | lettre qua SMTP; Mailpit khi phát triển | Đổi nhà cung cấp chỉ cần đổi cấu hình |
| QR | Chữ ký Ed25519 | Sau này kiểm tra được khi offline |
| Triển khai | Docker Compose, Caddy | Dựng lại toàn bộ bằng một lệnh |

Gói miễn phí của [Brevo cho gửi 300 email mỗi ngày](https://www.brevo.com/blog/best-transactional-email-api/), đủ để demo. Khi test tải, email phải trỏ về Mailpit.

Rust giúp API nhẹ và ổn định, nhưng điểm nghẽn khi mở bán thường là tranh chấp ghế trong cơ sở dữ liệu. Vì vậy giao dịch được giữ ngắn và hàng chờ điều tiết số người vào mua.

Cấu trúc mã nguồn (một repo):

- `web/`: Next.js
- `api/`: Cargo workspace gồm `domain`, `server`, `worker`
- `infra/`: Docker Compose, cấu hình Caddy, migration
- `loadtest/`: kịch bản k6

## Thiết kế dữ liệu và nghiệp vụ

Mỗi vé bán được, kể cả vé đứng, là một dòng trong bảng `inventory`. Nhờ đó chỉ có một cơ chế chống bán trùng.

| Bảng | Cột chính | Ràng buộc |
| --- | --- | --- |
| `events` | id, name, sale\_opens\_at, qr\_reveal\_at |  |
| `zones` | id, event\_id, kind (seated, standing), price |  |
| `inventory` | id, zone\_id, row, number, status (available, held, sold), order\_id | Duy nhất (zone\_id, row, number) |
| `orders` | id, email, phone, status, total, expires\_at, idempotency\_key | idempotency\_key duy nhất |
| `order_items` | order\_id, inventory\_id, price | Duy nhất (order\_id, inventory\_id) |
| `purchase_quota` | event\_id, email đã xác thực OTP, quantity | quantity từ 0 đến 4 |
| `payments` | order\_id, provider\_txn\_id, status, raw\_payload | provider\_txn\_id duy nhất |
| `tickets` | id, order\_id, inventory\_id, status (valid, used, revoked) | Một vé valid cho mỗi inventory\_id |
| `checkins` | ticket\_id, gate, device\_id, scanned\_at, result |  |
| `outbox` | id, type, payload, sent\_at, attempts |  |

Trạng thái đơn: `pending` → `paid`, hoặc `expired`, `cancelled`, `needs_refund`.

### Luồng mua vé

1. Người mua vào hàng chờ. Redis xếp thứ tự, mỗi giây cho vào một số người cấu hình được.
2. Đến lượt, người mua nhận token có hạn 15 phút và xác thực OTP qua email.
3. Chọn khu và ghế. Vé đứng chỉ chọn số lượng, hệ thống tự lấy chỗ trống.
4. API giữ chỗ trong một giao dịch: cộng hạn mức, khóa các dòng theo thứ tự id, chuyển sang `held`, tạo đơn hạn 10 phút. Thiếu một ghế thì hủy cả giao dịch.
5. Người mua thanh toán ở cổng giả lập.
6. Cổng gọi webhook. API kiểm tra chữ ký, chuyển ghế sang `sold`, tạo vé, ghi `outbox`.
7. Worker gửi email chứa liên kết xem vé. QR hiện từ thời điểm `qr_reveal_at`.

Xử lý ngoại lệ:

- **Quá hạn:** worker quét mỗi 10 giây, nhả ghế và trả lại hạn mức.
- **Webhook gửi lặp:** `provider_txn_id` trùng thì trả thành công và không làm gì thêm.
- **Tiền về sau khi hết hạn:** cấp vé nếu ghế còn trống và chưa vượt hạn mức, nếu không đánh dấu `needs_refund`.
- **Quét vé:** chỉ đổi `valid` sang `used` bằng một câu lệnh, nên hai máy quét cùng lúc chỉ một máy được chấp nhận.

Câu lệnh giữ ghế cốt lõi:

```sql
SELECT id FROM inventory
WHERE id = ANY($1) AND status = 'available'
ORDER BY id
FOR UPDATE SKIP LOCKED;
-- Số dòng trả về ít hơn số ghế yêu cầu: ROLLBACK
UPDATE inventory SET status = 'held', order_id = $2
WHERE id = ANY($1);
```

Vé đứng dùng cùng cách, lọc theo `zone_id` kèm `LIMIT` số lượng. PostgreSQL giữ ghế trực tiếp để tránh lệch dữ liệu giữa hai nơi. Chỉ chuyển bước giữ chỗ sang Redis nếu test tải cho thấy cơ sở dữ liệu không đạt ngưỡng.

### API

| Phương thức và đường dẫn | Chức năng |
| --- | --- |
| `POST /queue/join`, `GET /queue/status` | Vào hàng chờ, xem vị trí, nhận token |
| `POST /auth/otp`, `POST /auth/verify` | Gửi và kiểm tra OTP |
| `GET /events/{id}`, `GET /zones/{id}/seats` | Thông tin sự kiện, tình trạng ghế theo khu |
| `POST /orders` | Giữ chỗ (kèm header Idempotency-Key) |
| `GET /orders/{id}` | Trạng thái đơn, thời gian còn lại |
| `POST /orders/{id}/pay` | Chuyển sang cổng giả lập |
| `POST /payments/webhook` | Nhận kết quả thanh toán |
| `GET /tickets/{id}` | Xem vé và QR |
| `POST /checkin` | Soát vé |
| `GET /admin/stats` | Doanh thu, vé đã bán, tỷ lệ lấp đầy |

### Màn hình

- Trang sự kiện, phòng chờ, sơ đồ khu và ghế, thanh toán có đồng hồ đếm ngược, trang vé.
- Sơ đồ hiển thị theo hai cấp: toàn sân chọn khu, rồi mới tải ghế của khu đó. Trình duyệt không phải vẽ 50.000 ghế một lúc.
- Trang soát vé chạy trên điện thoại, trang doanh số tự làm mới mỗi 5 giây.

## Bảo mật, hạ tầng và kiểm thử

POC chạy công khai trên Internet nên vẫn cần mức bảo vệ tối thiểu.

- Chỉ mở cổng 80, 443 và SSH bằng khóa. PostgreSQL và Redis không mở ra ngoài.
- Giới hạn tần suất theo IP và email cho OTP, hàng chờ, tạo đơn.
- Webhook ký HMAC, token hàng chờ và QR có chữ ký, khóa bí mật không đưa vào mã nguồn.
- Trang soát vé và trang doanh số yêu cầu đăng nhập.
- Cập nhật bản vá Next.js, vì [dự án phát hành bản vá bảo mật thường xuyên](https://nextjs.org/blog).
- Sao lưu PostgreSQL mỗi ngày; ghi log có mã yêu cầu; theo dõi CPU, kết nối cơ sở dữ liệu, độ trễ API.

### Kịch bản kiểm thử

Dùng k6 chạy từ một máy khác để không tranh CPU với hệ thống.

| Kịch bản | Cách làm | Kết quả cần có |
| --- | --- | --- |
| Tranh một ghế | 1.000 người cùng giữ 1 ghế | Đúng 1 đơn thành công |
| Mở bán | 10.000 người vào hàng chờ, mua đến hết 50.000 vé | Đạt ngưỡng ở mục tiêu, tổng vé không vượt tồn kho |
| Vượt hạn mức | Một email gửi nhiều đơn song song | Không quá 4 vé |
| Thanh toán lỗi | Webhook trễ, lặp, đến sau hạn | Không mất đơn, không cấp vé hai lần |
| Sự cố | Khởi động lại API, worker, Redis khi đang bán | Không bán trùng, tự phục hồi |
| Soát vé | Hai máy quét cùng một mã | Một máy chấp nhận, một máy từ chối |

## Kế hoạch triển khai

Kế hoạch giả định bắt đầu 14/12/2026, gồm 1 lập trình viên Rust, 1 lập trình viên Next.js và 1 QA bán thời gian.

&#91;embedded content: kế hoạch POC theo tuần\]

| Tuần | Backend (Rust) | Frontend (Next.js) | Điều kiện qua tuần |
| --- | --- | --- | --- |
| 1 | Khung dự án, migration, nạp 50.000 vé, CI | Khung dự án, trang sự kiện | Dựng toàn bộ hệ thống bằng một lệnh |
| 2 | OTP, API ghế, giữ chỗ, hạn mức, nhả ghế | Sơ đồ khu và ghế, đồng hồ đếm ngược | Test tranh một ghế đạt |
| 3 | Cổng giả lập, webhook, tạo vé, outbox, email | Thanh toán, trang vé và QR | Mua trọn luồng, nhận được email thật |
| 4 | Hàng chờ, giới hạn tần suất, soát vé, thống kê | Phòng chờ, trang soát vé, trang doanh số | Demo nội bộ đầu cuối |
| 5 | Viết k6, tối ưu truy vấn và connection pool | Tối ưu cache, thử trên điện thoại | Chạy đủ các kịch bản kiểm thử |
| 6 | Sửa lỗi, tài liệu triển khai | Sửa lỗi, hoàn thiện giao diện | Demo cho BTC, có báo cáo test tải |

Tuần 3 có ngày nghỉ 1/1.

### Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| Đội chưa quen Rust, chậm tiến độ | Giữ một service, cắt trang doanh số trước nếu trễ |
| Một máy chủ không đạt ngưỡng tải | Đo từ tuần 2, tách PostgreSQL sang máy riêng |
| Hết hạn mức email hoặc vào thư rác | Xem vé trực tiếp trên web, xác thực tên miền gửi |
| Kết quả POC bị hiểu là sẵn sàng bán thật | Ghi rõ phần còn thiếu trong báo cáo demo |

### Sau POC

BTC quyết định làm tiếp khi các tiêu chí thành công đều đạt. Giai đoạn sau gồm cổng thanh toán thật, nhiều máy chủ, CDN và chống bot, máy chủ tại sân, hóa đơn điện tử và rà soát pháp lý.

### Cần chốt trước tuần 1

- [ ] Nhân sự thực tế và ngày bắt đầu
- [ ] Máy chủ và tên miền cho POC
- [ ] Sơ đồ khu, hạng vé và giá mẫu của sân Mỹ Đình
