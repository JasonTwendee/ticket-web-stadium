# 03. Cơ sở dữ liệu

Schema chuẩn: `db/migrations/0001_init.sql`.

## Quan hệ
```mermaid
erDiagram
  events ||--o{ zones : has
  zones ||--o{ inventory : has
  orders ||--|{ order_items : contains
  inventory ||--o{ order_items : referenced
  orders ||--o{ inventory : holds
  orders ||--o{ payments : receives
  orders ||--o{ tickets : issues
  tickets ||--o{ checkins : scanned
```

## Bất biến (test phải kiểm tra sau mỗi kịch bản tải)
Mỗi truy vấn dưới đây phải trả về **0 dòng**.

```sql
-- I1: một chỗ không có hai vé còn hiệu lực
SELECT inventory_id FROM tickets WHERE status IN ('valid','used')
GROUP BY inventory_id HAVING count(*) > 1;

-- I2: chỗ đã bán phải thuộc đơn paid
SELECT i.id FROM inventory i JOIN orders o ON o.id = i.order_id
WHERE i.status = 'sold' AND o.status <> 'paid';

-- I3: chỗ đang giữ phải thuộc đơn pending
SELECT i.id FROM inventory i JOIN orders o ON o.id = i.order_id
WHERE i.status = 'held' AND o.status <> 'pending';

-- I4: đơn paid có đủ vé
SELECT o.id FROM orders o LEFT JOIN tickets t ON t.order_id = o.id
WHERE o.status = 'paid' GROUP BY o.id, o.quantity HAVING count(t.id) <> o.quantity;

-- I5: hạn mức khớp với đơn pending + paid
SELECT q.event_id, q.email FROM purchase_quota q
LEFT JOIN orders o ON o.event_id = q.event_id AND o.email = q.email
                  AND o.status IN ('pending','paid')
GROUP BY q.event_id, q.email, q.quantity
HAVING q.quantity <> COALESCE(sum(o.quantity), 0);
```

## Dữ liệu mẫu (`server seed`)
Dữ liệu giả, không phải sơ đồ hay giá thật của sân Mỹ Đình. Lệnh seed chạy lại được (xóa dữ liệu cũ trước), từ chối chạy khi `APP_ENV=production`.

| Mã khu | Tên | Loại | Hàng × ghế | Số chỗ | Giá (VND) |
|---|---|---|---|---|---|
| A | Khán đài A | seated | 40 × 250 | 10.000 | 2.500.000 |
| B | Khán đài B | seated | 40 × 250 | 10.000 | 2.000.000 |
| C | Khán đài C | seated | 30 × 300 | 9.000 | 1.200.000 |
| D | Khán đài D | seated | 30 × 300 | 9.000 | 1.200.000 |
| VIP | Đứng VIP | standing | `GA` × 2.000 | 2.000 | 4.000.000 |
| GA | Đứng GA | standing | `GA` × 10.000 | 10.000 | 1.800.000 |

Tổng 50.000. Nhãn hàng khu ngồi: `R01`...`R40`. Chèn bằng `INSERT ... SELECT generate_series`.

Sự kiện mẫu: `sale_opens_at` = lúc seed, `starts_at` = +30 ngày, `qr_reveal_at` = lúc seed (đặt lại khi muốn demo BR-10).
Staff: `admin` và `gate1`, mật khẩu lấy từ `SEED_ADMIN_PASSWORD`, `SEED_GATE_PASSWORD`.
