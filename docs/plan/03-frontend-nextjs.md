# 03. Frontend Next.js — chi tiết

Phạm vi: toàn bộ frontend từ scaffold (T01), trang sự kiện (T04), seat map (T06), checkout (T08), mock gateway (T09), vé (T10), queue (T11), staff (T13/T14), E2E (T15).

## Quy ước

- Next.js 16 App Router; Server Component mặc định; `"use client"` ở leaf.
- TypeScript strict; type sinh từ OpenAPI; không `any`.
- Feature-based: `src/features/<domain>`; primitive ở `src/components/ui`.
- Không business logic trong component; server là nguồn sự thật.
- Mobile-first 360 px; chạm ≥44 px; keyboard; contrast.
- Tiếng Việt; tiền `vi-VN`; thời gian `Asia/Ho_Chi_Minh`.
- Token/session theo `docs/system/06-frontend-nextjs.md`.
- Mọi API qua `lib/api/client.ts`.

## Cấu trúc feature

```text
src/features/event/       fetch + view model
src/features/queue/       useQueuePolling, QueueStatus
src/features/verify/      OtpForm, useResendTimer
src/features/seats/       useSeatSelection, SeatCanvas, ZoneList, useIdempotency
src/features/checkout/    useCountdown, OrderSummary, PayActions
src/features/tickets/     useViewToken, TicketCard, QrCode
src/features/staff/       useStaffAuth, Scanner, ScanResult, StatsTable
src/features/mock-gateway/ outcomes
```

Không import chéo feature; chia sẻ qua `components/ui`/`lib`.

---

## T01 — Web scaffold

Đã mô tả ở `01-foundation.md` T01.2/T01.6. Bổ sung:

- `layout.tsx`: metadata, font, `globals.css`.
- `error.tsx`, `not-found.tsx`, `loading.tsx`.
- `lib/session.ts`: keys + get/set/clear an toàn SSR (`typeof window`).
- `lib/format.ts`: tiền/thời gian.
- `lib/api/errors.ts`: map code → message.
- Vitest + Testing Library; Playwright.

**Đạt:** `pnpm build/lint/tsc/test` xanh; trang placeholder 360 px.

---

## T06 — Sơ đồ ghế

**Phụ thuộc:** T04, API `GET /zones/{id}/seats` (BE T06.B1–T06.B4). **Owner:** FE. **Ước lượng:** 3 ngày.

### T06.1 API types + fetch

**File:** `features/seats/api.ts`, `lib/api/types.ts`.

**Việc làm**
- Type `SeatTuple`; guard `toSeat`.
- `fetchSeats(zoneId, admissionToken)`; cache `no-store`.
- Poll 10 s; abort khi unmount.
- Xử lý 401/403/503.

**Đạt:** dữ liệu 10.000 ghế parse đúng; không crash.

### T06.2 Trang `/seats` — chọn khu

**File:** `app/seats/page.tsx`, `features/seats/ZoneMap.tsx`, `ZoneList.tsx`.

**Việc làm**
- Fetch event/zones (từ event API hoặc props).
- SVG sơ đồ: 4 khán đài, sân, VIP, GA.
- Danh sách khu: giá, còn lại; hết vé disabled.
- Bấm → `/seats/[zoneId]`.
- Keyboard/aria; responsive.

**Đạt:** US-03 phần chọn khu; 360 px.

### T06.3 Canvas seat map

**File:** `features/seats/SeatCanvas.tsx`, `useSeatViewport.ts`, `useSeatSelection.ts`.

**Việc làm**
- `<canvas>` vẽ theo viewport; không render DOM từng ghế.
- Pan kéo; zoom wheel/pinch; nút +/-.
- Hit-test tọa độ → seat; hover/focus.
- Màu + ký hiệu: trống/đang chọn/không còn.
- Chọn tối đa 4; bỏ chọn; hiển thị danh sách đã chọn.
- `devicePixelRatio`; resize observer.
- Không vẽ nhãn từng ghế khi zoom nhỏ; chỉ khi đủ lớn.

**Đạt:** 10.000 ghế pan/zoom mượt trên điện thoại tầm trung; chọn ≤4.

### T06.4 Fallback nhập tay

- Form hàng + số ghế; thêm vào selection; validate theo zone.
- Dành cho người không dùng canvas/screen reader.
- Hiển thị lỗi rõ.

**Đạt:** chọn được ghế không cần canvas.

### T06.5 Đồng bộ và reconciliation

- Poll 10 s; merge dữ liệu mới.
- Ghế đã mất: bỏ khỏi selection, thông báo "Ghế ... vừa có người giữ".
- Ghế còn: giữ selection.
- Không reset selection khi refresh.
- Idempotency key: sinh mới khi selection/quantity đổi; giữ khi bấm lại.

**Đạt:** US-03 AC; test hook.

### T06.6 Khu đứng + phone + giữ chỗ

- Khu đứng: quantity 1–4; không canvas.
- Phone input `^0[0-9]{9}$`; hiển thị lỗi.
- Nút "Giữ chỗ": gọi `POST /orders` với token + key.
- Loading/disable chống double click.
- 409 `SEAT_UNAVAILABLE`: dùng `details.seat_ids`, bỏ chọn, refresh.
- 409 `SOLD_OUT`/`QUOTA_EXCEEDED`: thông báo.
- Thành công → `/checkout/[orderId]`.

**Đạt:** tạo đơn thật; lỗi hiển thị đúng.

### T06.7 Test T06

- Vitest: selection, reconciliation, key, guard, format.
- Playwright: chọn khu, chọn 4 ghế, giữ chỗ (compose).
- Manual: 10k ghế trên điện thoại.

**Đạt:** gate P1 phần FE.

### T06.8 A11y/perf

- Keyboard focus ghế; aria-live selection count.
- Canvas có mô tả + fallback.
- Bundle: canvas code trong route, không layout.
- Không re-render toàn bộ khi hover.

**Đạt:** Lighthouse a11y cơ bản; không jank.

---

## T08 — Checkout

**Phụ thuộc:** T07 BE. **Owner:** FE. **Ước lượng:** 1,5 ngày.

### T08.1 Fetch order

- `GET /orders/{id}` với buyer token.
- 401 → `/verify`; 404 → thông báo; 409/expired → trạng thái.
- Hiển thị items, tổng, trạng thái.

**Đạt:** dữ liệu đúng; không lộ đơn người khác.

### T08.2 Countdown

**File:** `features/checkout/useCountdown.ts`.

**Việc làm**
- Nhận `expires_at`, `server_time`.
- Tính offset = `server_time - Date.now()` một lần; đếm bằng `performance.now()`.
- Hiển thị mm:ss; cập nhật mỗi giây.
- <60 s đổi màu + `aria-live`.
- Hết giờ: khóa nút, báo "Hết thời gian giữ chỗ", nút chọn lại.
- Test giả lập lệch giờ máy khách.

**Đạt:** đổi giờ máy khách không ảnh hưởng; hết giờ đúng.

### T08.3 Hành động

- "Thanh toán" → `POST /orders/{id}/pay` → `window.location.href = redirect_url`.
- "Hủy đơn" → dialog xác nhận → `POST /cancel` → về `/seats`; 409 hiển thị.
- Sau khi quay lại từ gateway: poll 2 s đến khi khác pending hoặc 30 s.
- `paid` → `/tickets/[orderId]`; `needs_refund` → thông báo.
- Loading/disable; không double click.

**Đạt:** US-04.

### T08.4 Trạng thái lỗi

- 401/403/404/409/429/503 mapping.
- Mạng lỗi: retry.
- Hết hạn khi đang thanh toán: thông báo, không treo.

**Đạt:** test các trạng thái.

### T08.5 Test T08

- Vitest countdown; Playwright hết hạn/hủy.
- Manual: đổi giờ máy 10 phút.

**Đạt:** gate P1 phần checkout.

### T08.6 Responsive/a11y

- 360 px; nút 44 px; focus; screen reader đọc tổng/thời gian.
- Không dùng màu đỏ một mình.

**Đạt:** kiểm tra mobile.

---

## T09 — Mock gateway

**Phụ thuộc:** T09 BE. **Owner:** FE. **Ước lượng:** 0,5–1 ngày.

### T09.1 Trang `/mock-gateway`

- Đọc `#t=pay_token`; lưu tạm; xóa hash.
- Lưu `orderId` vào `sessionStorage` trước khi redirect từ checkout để quay lại đúng đơn (pay token chỉ mang `oid`).
- Banner "Bản thử nghiệm, không thu tiền thật".
- 4 nút: Thành công, Thất bại, Thành công trễ, Gửi lặp.
- Delayed: input giây 1..900.

**Đạt:** token đọc/xóa đúng; UI rõ.

### T09.2 Gọi complete

- `POST /mock-gateway/complete` body `{pay_token, outcome, delay_seconds?}`.
- 202 → hiển thị "Đang xử lý"; quay lại checkout hoặc poll.
- Lỗi token hết hạn → thông báo đơn hết hạn.
- Không log token.

**Đạt:** 4 outcome chạy.

### T09.3 Test

- Vitest parse hash; Playwright success/fail.
- Manual duplicate.

**Đạt:** gate P2 phần FE.

---

## T10 — Vé và QR

**Phụ thuộc:** T10 BE. **Owner:** FE. **Ước lượng:** 1,5 ngày.

### T10.1 View token

**File:** `features/tickets/useViewToken.ts`.

- Đọc `#t=...`; lưu `sessionStorage`; `history.replaceState` xóa.
- Không có token → dùng buyer token nếu có; nếu không → 401.
- Test.

**Đạt:** link email mở được không cần OTP.

### T10.2 Trang `/tickets/[orderId]`

- Fetch `GET /orders/{id}/tickets` với view/buyer.
- Mỗi vé thẻ: khu, hàng, ghế, trạng thái.
- Trước `qr_reveal_at`: hiển thị thời điểm mở, không QR.
- Sau: render QR (thư viện `qrcode`), kích thước đủ quét.
- Vé `used`: mờ + nhãn "Đã soát".
- Loading/error/404.

**Đạt:** US-05; QR quét được.

### T10.3 QR render

- `qrcode` (hoặc `qrcode.react`) render canvas/svg; dynamic import nếu nặng.
- Không gửi QR ra analytics/log.
- In được (CSS print) nếu cần.

**Đạt:** QR đúng nội dung; không lỗi.

### T10.4 Email link flow

- Link `{PUBLIC_URL}/tickets/{orderId}#t=...`.
- Trang xử lý hash; không yêu cầu OTP.
- Nếu token hết hạn → thông báo.

**Đạt:** E2E-02.

### T10.5 Test

- Vitest token; Playwright ticket reveal/used.
- Manual quét QR bằng điện thoại.

**Đạt:** gate P2.

### T10.6 Polish

- Responsive; contrast; QR size; trạng thái vé.
- Không cache dữ liệu vé quá lâu (vé có thể used).

**Đạt:** mobile OK.

---

## T11 — Phòng chờ

**Phụ thuộc:** T11 BE. **Owner:** FE. **Ước lượng:** 1 ngày.

### T11.1 Join queue

**File:** `features/queue/useQueue.ts`, `app/queue/page.tsx`.

- Nếu chưa có `sid`: `POST /queue/join`; lưu.
- Nếu có: gọi status; 404 → join lại.
- Hiển thị vị trí, câu "Đừng đóng trang này".
- Trước giờ mở bán: thông báo giờ.

**Đạt:** reload giữ vị trí.

### T11.2 Polling

- Dùng `poll_after_ms`; clamp 2–10 s.
- Lỗi mạng: backoff 5/10/20 s.
- Tab ẩn vẫn poll (theo đặc tả).
- `admitted`: lưu `admissionToken`, chuyển `/verify`.
- 503: thông báo, tiếp tục thử.

**Đạt:** US-01.

### T11.3 Test

- Vitest hook với fake timers.
- Playwright reload/giữ vị trí (compose, admit nhanh).
- Manual 2 tab.

**Đạt:** gate P3 phần queue.

---

## T13 — Staff login + scan

**Phụ thuộc:** T13 BE. **Owner:** FE. **Ước lượng:** 1,5 ngày.

### T13.1 `/staff/login`

- Form username/password; `POST /staff/login`.
- Lưu `staffToken`, `role`; `gate` → scan; `admin` → stats.
- 429 hiển thị chờ; lỗi generic.
- Không lưu password.

**Đạt:** login; role route đúng.

### T13.2 `/staff/scan` layout

- Chọn cổng một lần (`G1`, `G2`...); lưu session.
- `device_id` sinh một lần mỗi thiết bị (`crypto.randomUUID`), lưu.
- Camera sau; xin quyền; thông báo nếu HTTP/không quyền.
- Nút chuyển camera (nếu có).
- Ô nhập mã thủ công.

**Đạt:** camera chạy trên HTTPS; fallback nhập tay.

### T13.3 QR scanner

- Chọn `@zxing/browser`; dynamic import chỉ route scan.
- Decode liên tục; throttle; dừng khi gửi.
- Không quét lại cùng mã trong 3 s.
- Cleanup khi unmount.

**Đạt:** quét QR thật trên điện thoại.

### T13.4 Kết quả

- Gọi `POST /checkin`; full-screen 2 s:
  - `accepted`: xanh, âm thanh thành công.
  - `already_used`: đỏ, hiển thị `first_scan.at/gate`.
  - `invalid_signature`/`wrong_event`/`not_found`/`revoked`: đỏ + lý do.
- Sau 2 s quay lại camera; lịch sử gần đây (tùy chọn).
- Không log QR.

**Đạt:** US-06; quét lại bị từ chối.

### T13.5 Test

- Vitest result mapping; Playwright manual input (headless).
- Manual điện thoại thật.

**Đạt:** gate P3 phần scan.

### T13.6 A11y/UX

- Nút lớn; âm thanh có thể tắt; rung (nếu hỗ trợ).
- Không chỉ dựa màu; chữ rõ.
- Màn hình sáng.

**Đạt:** dùng được ngoài trời (tương đối).

---

## T14 — Doanh số

**Phụ thuộc:** T14 BE. **Owner:** FE. **Ước lượng:** 0,5 ngày.

### T14.1 `/staff/stats`

- Chỉ admin; gate → chặn.
- Fetch `GET /admin/stats`; poll 5 s.
- Thẻ tổng: doanh thu, sold, held, available, checked_in, needs_refund.
- Bảng theo khu.

**Đạt:** US-07.

### T14.2 Format và trạng thái

- Tiền `vi-VN`; số nguyên; loading/error/empty.
- Không cache quá 5 s.
- Responsive: bảng cuộn ngang trên mobile.

**Đạt:** đọc được trên điện thoại.

### T14.3 Test

- Vitest format; Playwright role gate.
- So số với API.

**Đạt:** gate P3.

### T14.4 Polish

- Màu trạng thái; contrast; aria-live nhẹ (không spam).
- Không tự refresh khi tab ẩn (tùy chọn).

**Đạt:** ổn định.

---

## T15 — E2E Playwright

**Phụ thuộc:** T10–T14. **Owner:** FE + QA. **Ước lượng:** 1,5 ngày.

### T15.1 Hạ tầng E2E

- `web/e2e/`; config baseURL `https://localhost` hoặc `http://localhost:3000`.
- Compose test: `LOADTEST_MODE=true`, `QUEUE_ADMIT_PER_SECOND` cao, Mailpit.
- Helper: reset DB/Redis trước suite; tạo event/zone nhỏ hoặc dùng seed.
- Mailpit API lấy email.

**Đạt:** chạy local 1 lệnh.

### T15.2 Kịch bản

- E2E-01 mua trọn luồng.
- E2E-02 mở link email.
- E2E-03 scan lần 1/2 (nhập mã tay).
- E2E-04 checkout hết hạn.
- E2E-05 queue reload.
- E2E-06 gate stats bị chặn.
- E2E-07 QR trước reveal.

**Đạt:** tất cả xanh.

### T15.3 CI

- Job e2e (có thể nightly): compose up, migrate/seed, Playwright.
- Artifact screenshot/video khi fail.
- Không chạy load trong CI.

**Đạt:** CI e2e ổn định.

### T15.4 Test data

- Email riêng mỗi spec.
- Dọn dữ liệu hoặc DB riêng.
- Không phụ thuộc thứ tự spec.

**Đạt:** chạy lại không flaky.

### T15.5 Report

- Ghi kịch bản đã chạy, môi trường, commit.
- Flaky test phải sửa, không skip.

**Đạt:** gate P3.

---

## Gate FE

| Gate | Điều kiện |
|---|---|
| P0 | Trang `/` render event; 360 px; types sinh |
| P1 | Seat map 10k; chọn 4; giữ chỗ; checkout countdown |
| P2 | Mock gateway; vé; QR; email link |
| P3 | Queue reload; scan; stats; E2E |
| P4 | Mobile perf; bundle; a11y |

## Review focus FE

- Server Component mặc định; `"use client"` hợp lý?
- Token không vào URL/log; hash xóa?
- Countdown dùng `server_time`, không giờ máy?
- Seat canvas không render 10k DOM?
- Selection reconciliation đúng?
- Idempotency key đổi đúng lúc?
- Error mapping đủ 401/403/404/409/429/503?
- Loading/error/empty đủ?
- 360 px/44 px/keyboard?
- QR scanner dynamic import, cleanup?
- Không có `any`, không type trùng OpenAPI?

## Lệnh kiểm tra FE

```bash
cd web
pnpm lint
pnpm tsc --noEmit
pnpm test
pnpm build
pnpm e2e
pnpm openapi:types && git diff --exit-code src/lib/api/schema.d.ts
```
