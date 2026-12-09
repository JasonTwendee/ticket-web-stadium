# 04. Dữ liệu và hợp đồng

## 1. Quản trị schema

### Nguồn chuẩn
- `db/migrations/0001_init.sql` là schema hiện tại (promote ở T01.0).
- Không sửa migration đã merge. Thay đổi = migration mới.
- Thứ tự ưu tiên: migration > OpenAPI > flows > requirements.

### Quy trình migration

```text
1. Đề xuất thay đổi + lý do + ảnh hưởng dữ liệu
2. Review (protected file)
3. Tạo db/migrations/NNNN_xxx.sql
4. server migrate trên DB trắng + DB có dữ liệu
5. Chạy I1–I5 + D1–D7
6. Cập nhật docs/system/03-data-model.md
7. Cập nhật entity index
8. Commit migration + docs cùng PR
```

Quy tắc:
- Một migration = một thay đổi logic.
- Không `DROP` cột đang dùng nếu chưa có kế hoạch; POC có thể nhưng phải backup.
- Index lớn dùng `CONCURRENTLY` (ngoài transaction).
- Backfill tách khỏi DDL nếu bảng lớn.
- Ghi rollback note nếu phá dữ liệu.

### Task DB

| ID | Việc | Phụ thuộc | Đạt |
|---|---|---|---|
| DB-01 | Promote `0001_init.sql`; chạy migrate DB trắng | T01 | 11 bảng, không lỗi |
| DB-02 | Seed 50.000 + staff | DB-01 | count đúng; chạy lại |
| DB-03 | Script kiểm I1–I5, D1–D7 | DB-02 | 0 dòng/khớp |
| DB-04 | Test migration/seed | DB-02 | cargo test |
| DB-05 | Đo query giữ chỗ/seat map/stats; đề xuất index 0002 nếu cần | T16 | EXPLAIN + số đo |
| DB-06 | Backup/restore script | T01 | restore thử |

## 2. Seed

### Yêu cầu
- Chạy lại được; xóa dữ liệu cũ trong transaction.
- Từ chối `APP_ENV=production`.
- Đúng 50.000 inventory; không nhân đôi.
- Staff hash Argon2id; mật khẩu từ env.
- Log tổng, không log mật khẩu.

### Kiểm tra sau seed

```sql
SELECT count(*) FROM inventory;                                -- 50000
SELECT z.code, count(*) FROM zones z JOIN inventory i ON i.zone_id=z.id GROUP BY z.code;
SELECT count(*) FROM tickets;                                  -- 0
SELECT count(*) FROM orders;                                   -- 0
SELECT count(*) FROM staff_users;                              -- 2
```

### Task
- T02.2–T02.4.

## 3. OpenAPI

### Quy trình thay đổi
1. Sửa `api-spec/openapi.yaml` (protected).
2. Validate (Spectral/Redocly hoặc `openapi-generator validate`).
3. Sinh type FE; commit.
4. Cập nhật `docs/system/04-api-contracts.md` nếu ngữ nghĩa đổi.
5. Thêm/sửa contract test.
6. Cập nhật route index.

### Quy ước
- Base `/api/v1`.
- Error envelope thống nhất.
- Security scheme: `admission` header, `buyer`/`view`/`staff` bearer.
- Response lỗi cụ thể: 400/401/403/404/409/422/429/503 (bổ sung trước T15).
- `additionalProperties: false` cho DTO request nếu có thể.
- Không đổi tên field tùy tiện; FE và BE cùng PR nếu breaking.

### Lỗ hổng cần bổ sung

| # | Thiếu | Ưu tiên |
|---|---|---|
| 1 | Response 400/401/403/409/422/429/503 cho từng endpoint | P2 |
| 2 | Mô tả role `admin` cho `/admin/stats` | P3 |
| 3 | Mô tả `details.seat_ids` | P1 |
| 4 | Mô tả `Retry-After` | P3 |
| 5 | `examples` cho order/ticket/error | P3 |
| 6 | `operationId` cho type generation | P2 |
| 7 | `tags` nhóm endpoint | P3 |
| 8 | `servers` dev/prod | P1 |

### Task API

| ID | Việc | Phụ thuộc | Đạt |
|---|---|---|---|
| API-01 | Validate OpenAPI trong CI | T01 | job xanh |
| API-02 | Sinh type FE + diff check | T01 | không lệch |
| API-03 | Bổ sung response lỗi + operationId | T05 | validate |
| API-04 | Contract test route ↔ OpenAPI | T15 | pass |
| API-05 | Rà divergence register | T18 | 0 mở |

## 4. Contract test

### Mục tiêu
Đảm bảo BE trả đúng shape OpenAPI, FE không lệch.

### Cách làm
- BE: test serialize response mẫu; so JSON schema (hoặc snapshot có kiểm soát).
- FE: type check từ schema; test client parse.
- CI: `openapi-typescript` + `git diff --exit-code`.
- E2E: gọi thật, assert field bắt buộc.

### Không làm
- Không snapshot toàn bộ response dễ vỡ.
- Không duplicate schema thủ công ở FE.

## 5. Divergence register

| # | Điểm lệch | Quyết định | Task đóng |
|---|---|---|---|
| 1 | `GET /tickets/{id}` vs `/orders/{id}/tickets` | OpenAPI | API-05 |
| 2 | `04-api.md` thiếu endpoint | OpenAPI | API-05 |
| 3 | OpenAPI chỉ `default` error | Bổ sung | API-03 |
| 4 | Role admin stats | Description + test | T14 |
| 5 | Seat tuple | Giữ; type guard | T06 |
| 6 | `/dev/admission` tạm | Xóa T11 | T11.5 |
| 7 | CSP thiếu | Bổ sung | SEC-03 |
| 8 | Quota 0 giữ/xóa | Giữ | T07 |
| 9 | UUIDv7 | Chốt T01 | T01 |
| 10 | `chrono` vs `time` | Chốt T01 | T01 |

## 6. Chất lượng dữ liệu

### Bất biến
I1–I5 (xem `docs/system/02-domain-model.md`). Chạy:
- sau mỗi test integration tranh chấp;
- sau mỗi kịch bản k6;
- trước demo;
- khi nghi sự cố.

### Kiểm tra bổ sung

| Mã | Query | Kỳ vọng |
|---|---|---|
| D1 | `count(*) inventory` | 50.000 sau seed |
| D2 | count theo zone | khớp bảng |
| D3 | available ⇔ order_id null | 0 lệch |
| D4 | `sum(order_items.price) = orders.total` | 0 lệch |
| D5 | tickets paid = quantity | 0 lệch |
| D6 | provider_txn_id trùng | 0 |
| D7 | outbox attempts >=10 chưa gửi | cảnh báo |

### Script
`scripts/db-check.sql` + `scripts/db-check.sh`; Make target `make db-check`.

## 7. Index và hiệu năng

### Index hiện có
- `orders_pending_expiry`
- `inventory_available`
- `inventory_order`
- `tickets_one_live_per_seat`
- `tickets_order`
- `checkins_ticket`
- `outbox_due`

### Ứng viên (chỉ thêm khi đo)
| Index | Lý do | Đo ở |
|---|---|---|
| `inventory (zone_id, status)` | stats/seat count | T17 |
| `payments (order_id)` | audit | T17 |
| `orders (event_id, email)` | quota/history | T17 |
| `tickets (order_id, status)` | tickets list | T17 |

Không thêm mù. Dùng `EXPLAIN (ANALYZE, BUFFERS)` trước/sau.

### Query cần đo
- Giữ chỗ (lock + update).
- Seat map 10k.
- Expiry batch.
- Stats aggregate.
- Check-in update.

## 8. Retention và backup

- Giữ dữ liệu demo để đối soát; backup 7 ngày.
- Không hard-delete order/ticket/payment.
- Seed được phép truncate (chỉ dev/load).
- Log xoay vòng; không chứa PII.
- Trước chia sẻ DB: ẩn email/phone.

## 9. Task tổng hợp

| Task | Nội dung | Gate |
|---|---|---|
| T01.0 | Promote asset | P0 |
| T02.1–T02.4 | Migration + seed | P0 |
| T07.2–T07.5 | Query hold | P1 |
| T09.3–T09.4 | Fulfil/reclaim | P2 |
| T16/T17 | Đo index | P4 |
| T18 | Backup/restore | P5 |
