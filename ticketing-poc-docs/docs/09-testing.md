# 09. Kiểm thử

## Tầng test
| Tầng | Công cụ | Phạm vi |
|---|---|---|
| Unit | `cargo test`, Vitest | QR, chữ ký, validate, tính tiền |
| Integration | `cargo test` với PostgreSQL và Redis thật | Luồng trong `05-flows.md`, đồng thời |
| E2E | Playwright | Mua trọn luồng, soát vé |
| Tải | k6 từ máy khác | Các kịch bản dưới |

## Test integration bắt buộc
| Mã | Cho trước, khi | Thì |
|---|---|---|
| IT-01 | 1 ghế trống, 1.000 yêu cầu giữ song song (email khác nhau) | 1 thành công, 999 `SEAT_UNAVAILABLE` |
| IT-02 | 1 email, 10 đơn song song mỗi đơn 2 vé | đúng 2 đơn thành công |
| IT-03 | Khu đứng còn 3 chỗ, hai đơn 2 vé song song | 1 thành công, 1 `SOLD_OUT`, còn 1 chỗ |
| IT-04 | Cùng idempotency key, gửi 5 lần song song | 1 đơn, các lần khác trả cùng đơn |
| IT-05 | Cùng key, nội dung khác | `IDEMPOTENCY_MISMATCH` |
| IT-06 | Đơn quá hạn, chạy job nhả chỗ | `expired`, ghế trống, hạn mức trả lại |
| IT-07 | Webhook cùng txn gửi 3 lần song song | 1 payment, đủ vé một lần, 1 outbox |
| IT-08 | Tiền về sau hết hạn, ghế còn trống | `paid` |
| IT-09 | Tiền về sau hết hạn, ghế đã bán người khác | `needs_refund`, hạn mức không đổi |
| IT-10 | Sai số tiền | không có vé, `needs_refund`, ghế được nhả |
| IT-11 | Webhook chữ ký sai hoặc quá 5 phút | 401, không đổi dữ liệu |
| IT-12 | Hai lần quét song song một vé | 1 `accepted`, 1 `already_used` |
| IT-13 | QR bị sửa 1 ký tự | `invalid_signature` |
| IT-14 | OTP sai 5 lần | mã bị hủy |
| IT-15 | Admit khi active đầy | không ai được thêm |
| IT-16 | Hai worker chạy cùng lúc | không nhả hoặc gửi một mục hai lần trong điều kiện bình thường |

Sau mỗi test đồng thời và mỗi kịch bản tải, chạy bất biến I1-I5.

## Kịch bản k6 (`loadtest/`)
Bật `LOADTEST_MODE=true`, SMTP = mailpit, `QUEUE_ADMIT_PER_SECOND=100`. Mỗi VU dùng email riêng.

| File | Tải | Ngưỡng đạt |
|---|---|---|
| `hot_seat.js` | 1.000 VU cùng 1 ghế | đúng 1 lần 201, không 5xx |
| `queue.js` | 10.000 VU poll hàng chờ 10 phút | lỗi < 0,5%, p95 status < 300 ms |
| `onsale.js` | tăng đến 100 đơn/giây, mua đến khi hết 50.000 vé | p95 `POST /orders` < 500 ms, 5xx < 0,5%, I1-I5 sạch |
| `chaos` (thủ công) | chạy `onsale.js`, lần lượt restart server, worker, redis | I1-I5 sạch, tự phục hồi |
| `checkin.js` | 20 request/giây | p95 < 500 ms |

`409 SOLD_OUT` và `SEAT_UNAVAILABLE` là kết quả hợp lệ, không tính lỗi.

## Báo cáo
`loadtest/REPORT.md`: cấu hình máy, commit, cấu hình biến, p50/p95/p99, tỷ lệ lỗi, CPU/RAM, kết quả I1-I5, điểm nghẽn. Không đạt ngưỡng thì ghi đúng như vậy kèm đề xuất.
