# 06. Frontend Next.js

## Design system

Nguồn: `DESIGN.md` (Apple-inspired) + override **Midnight Sapphire + Champagne** (navy/sapphire/champagne/ivory, accent theo khu). Token chính:

| Nhóm | Giá trị |
|---|---|
| Accent | Action Sapphire `#1E3A5F`, Champagne `#D4AF37`, focus `#FFB703`, dark-surface link `#8FB3D9` |
| Zone accents | A `#2F5D8A`, B `#F2B705`, C `#00695C`, D `#6A1B9A`, VIP `#9A5B2A`, GA `#2E7D32` |
| Surface | White `#ffffff`, ivory `#F7F3EA`, cream `#FBF7EF`, pearl `#FFFDF7`, navy tiles `#0B1B2B/#13273A/#102A43/#07121C`, black `#000` |
| Text | Ink `#0B1B2B`, muted `#5F6B76`, on-dark `#FBF7EF` / `#D8C9B0` |
| Type | Inter / Inter Tight (SF Pro substitute); body 17px/400/1.47; display 600, tracking âm |
| Radius | pill 9999, card 18px, pearl 11px, utility 8px |
| Elevation | Không shadow trên card/button; một product shadow `rgba(0,0,0,.22) 3px 5px 30px` cho vé/artifact |
| Motion | 150–250ms, active scale 0.95, tôn trọng `prefers-reduced-motion` |

Quy tắc: xen kẽ tile trắng/ivory/navy; section 80px (mobile 48px); sapphire là action, champagne là CTA/nhấn, accent theo khu; CTA dạng pill; utility card hairline; footer navy. Đỏ `#B3261E` chỉ dùng cho error/destructive. Gradient chỉ dùng làm overlay ảnh hero; không dùng gradient trang trí trên card/button.

Ảnh: hero và khán đài dùng ảnh thật Mỹ Đình từ Wikimedia Commons, credit ở footer/`CREDITS.md`. Không dùng ảnh chính thức của sự kiện khi chưa có quyền.

## Stack và nguyên tắc

- Next.js 16.x (bản vá mới nhất), App Router, TypeScript strict, Tailwind CSS, pnpm.
- `output: "standalone"`, chạy cổng 3000, user không phải root trong Docker.
- Server Component mặc định; `"use client"` chỉ ở leaf tương tác.
- Không truy cập DB, không chứa luật nghiệp vụ. Server là nguồn sự thật.
- Mọi API call qua một client có kiểu sinh từ `api-spec/openapi.yaml`.
- Chữ hiển thị tiếng Việt; tiền `vi-VN`; thời gian `Asia/Ho_Chi_Minh`.

## Route map

| Route | Màn hình | Rendering | Auth |
|---|---|---|---|
| `/` | Danh sách sự kiện + hero | Server, revalidate 5 s | — |
| `/events/[id]` | Chi tiết sự kiện, hạng vé, sơ đồ 3D | Server, revalidate 5 s | — |
| `/queue` | Phòng chờ (nhận `?event=`) | Client | — |
| `/verify` | Email + OTP | Client | adm token |
| `/seats` | Chọn khu | Client | adm token |
| `/seats/[zoneId]` | Chọn ghế/số lượng, nhập phone | Client | adm token |
| `/checkout/[orderId]` | Tóm tắt, countdown, QR thanh toán/hủy | Client | buyer token |
| `/mock-gateway` | Xác nhận thanh toán (thành công/hủy) | Client | pay token trong hash |
| `/tickets/[orderId]` | Vé + QR | Client | view/buyer token |
| `/staff/login` | Đăng nhập | Client | — |
| `/staff/scan` | Quét QR | Client | staff token |
| `/my-tickets` | OTP tra cứu vé, QR, gửi lại email | Client | customer token |
| `/terms` | Điều khoản mua vé | Server | — |
| `/privacy` | Chính sách bảo mật | Server | — |
| `/refund-policy` | Chính sách hoàn vé | Server | — |
| `/anti-speculation` | Chống đầu cơ/chợ đen vé | Server | — |
| `/staff/events` | Tạo/đăng bán/tạm ẩn sự kiện | Client | staff admin |
| `/staff/events/[id]` | Sửa sự kiện, lineup/gallery/FAQ | Client | staff admin |
| `/staff/stats` | Doanh số theo sự kiện | Client | staff admin |

Trang chủ lấy danh sách sự kiện published từ API. `NEXT_PUBLIC_EVENT_ID` chỉ còn là fallback cho luồng cũ/E2E; event đang mua được lưu trong `sessionStorage` (`ticketing.eventId`) và truyền qua `?event=` từ trang chi tiết.
Server-side gọi API qua `INTERNAL_API_URL`; client gọi same-origin `/api/v1`.

## Cấu trúc thư mục

```text
web/
  src/
    app/
      layout.tsx
      globals.css
      page.tsx                     # /
      queue/page.tsx
      verify/page.tsx
      seats/page.tsx
      seats/[zoneId]/page.tsx
      checkout/[orderId]/page.tsx
      mock-gateway/page.tsx
      tickets/[orderId]/page.tsx
      staff/login/page.tsx
      staff/scan/page.tsx
      staff/stats/page.tsx
      error.tsx
      not-found.tsx
      loading.tsx
    components/
      ui/                          # button, input, dialog, badge, skeleton
      layout/                      # header, footer, container
      seats/                       # ZoneMap, SeatCanvas, SeatLegend
      tickets/                     # TicketCard, QrCode, RevealCountdown
      staff/                       # Scanner, ScanResult, StatsTable
    features/
      event/                       # fetch + view model
      queue/                       # polling hook, state
      verify/                      # otp form, resend timer
      seats/                       # selection, reconciliation, idempotency
      checkout/                    # countdown, pay/cancel actions
      tickets/                     # view token, ticket fetch
      staff/                       # login, scan, stats
    lib/
      api/client.ts                # typed fetch wrapper
      api/schema.d.ts              # generated, không sửa tay
      api/errors.ts                # map code → message
      api/types.ts                 # type guard cho tuple SeatMap
      session.ts                   # sessionStorage keys
      format.ts                    # tiền, thời gian
      qr.ts                        # parse/format QR nếu cần
    styles/
  e2e/
  public/
  next.config.ts
  tailwind.config.ts
  tsconfig.json
  package.json
  pnpm-lock.yaml
```

Quy ước tên: file `kebab-case`, component `PascalCase`, hook `use-*`, type `PascalCase`. Không import chéo giữa các feature; chia sẻ qua `components/ui` hoặc `lib`.

## Trạng thái phiên

`sessionStorage`:

| Key | Nội dung | Vòng đời |
|---|---|---|
| `sid` | Queue session id | Đến khi mua xong |
| `admissionToken` | JWT adm | 15 phút |
| `buyerToken` | JWT buyer | 30 phút |
| `idempotencyKey` | Key của lựa chọn hiện tại | Đổi khi lựa chọn đổi |
| `staffToken` | JWT staff | 12 giờ (sessionStorage; đăng nhập lại khi đóng tab) |
| `gate` | Cổng đã chọn | Trong ca |

Quy tắc:
- Thiếu `admissionToken` ở trang cần mua → `/queue`.
- `401` → `/verify`; `403 NOT_ADMITTED` → `/queue`.
- Token view đọc từ `location.hash` (`#t=...`), lưu `sessionStorage`, rồi `history.replaceState` xóa hash.
- Không đưa token vào query string hay log.
- Sinh `idempotencyKey` mới khi lựa chọn thay đổi; bấm lại cùng lựa chọn dùng key cũ.

## API client

```ts
// lib/api/client.ts
export async function api<T>(path: string, init?: RequestInit & { token?: string }): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.token ? { authorization: `Bearer ${init.token}` } : {}), ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) throw await toApiError(res);
  return res.json() as Promise<T>;
}
```

- Type sinh: `pnpm openapi-typescript ../api-spec/openapi.yaml -o src/lib/api/schema.d.ts`.
- Không viết tay shape trùng OpenAPI.
- `SeatMap.seats` là tuple; viết `toSeat()` type guard.
- Error: map `code` → message theo `04-api-contracts.md`; fallback message server.
- Server Component dùng `fetch(`${process.env.INTERNAL_API_URL}/api/v1/...`, { next: { revalidate: 5 } })`.
- Không gọi API trực tiếp từ component nếu đã có hook/feature.

## Màn hình

### `/` — Sự kiện (Server Component)

- Fetch event + zones; revalidate 5 s.
- Hiển thị tên, địa điểm, thời gian, countdown tới `sale_opens_at` hoặc `starts_at`.
- Danh sách khu: giá, còn lại; khu hết vé mờ.
- CTA "Mua vé" → `/queue`.
- Trạng thái loading/error/empty; metadata SEO; ảnh/OG nếu có.
- Không cache dữ liệu tồn kho quá 5 s.

### `/queue` — Phòng chờ

- Join nếu chưa có `sid`; lưu `sid`.
- Poll `GET /queue/status` theo `poll_after_ms`; hiển thị vị trí, câu "Đừng đóng trang này".
- Khi `admitted`: lưu `admissionToken`, chuyển `/verify`.
- Lỗi mạng: backoff 5/10/20 s; tab ẩn vẫn poll (server bỏ chỗ sau 60 s không poll).
- 404: join lại; 503: thông báo hệ thống bận, thử lại.
- Không dùng WebSocket.

### `/verify` — Email + OTP

- Bước 1: email; gọi `POST /auth/otp`; hiển thị "Đã gửi mã".
- Bước 2: 6 ô OTP; `POST /auth/verify`; lưu `buyerToken`; chuyển `/seats`.
- Resend sau 60 s; đếm ngược; sai 5 lần khóa mã, yêu cầu gửi lại.
- Validate email client; server vẫn chuẩn hóa.
- Hiển thị lỗi `RATE_LIMITED` với thời gian chờ.

### `/seats` — Chọn khu

- Sơ đồ 3D CSS: 4 khán đài quanh sân, VIP gần sân khấu, GA; mỗi khu là link chọn.
- Danh sách khu lấy theo event trong `sessionStorage`; nếu thiếu thì fallback `EVENT_ID`.
- Danh sách khu: giá, còn lại; khu hết mờ, không bấm.
- Bấm khu → `/seats/[zoneId]`.
- Responsive 360 px; keyboard focus.

### `/seats/[zoneId]` — Chọn ghế/số lượng

- Khu ngồi: `<canvas>` lưới ghế (tối đa 10.000), chế độ 3D/2D, pan/zoom, chọn tối đa 4.
- Màu + ký hiệu: trống, đang chọn, không còn (không chỉ dùng màu).
- Có ô nhập hàng + số ghế cho người không dùng canvas.
- Tải lại sơ đồ mỗi 10 s; giữ lựa chọn còn hợp lệ; ghế vừa mất → báo rõ, bỏ khỏi lựa chọn.
- Khu đứng: chọn số lượng 1–4, không có lưới.
- Nhập số điện thoại `^0[0-9]{9}$`; nút "Giữ chỗ" → `POST /orders` với `Idempotency-Key`.
- 409 `SEAT_UNAVAILABLE`: dùng `details.seat_ids`, bỏ chọn, refresh.
- 409 `SOLD_OUT`/`QUOTA_EXCEEDED`: thông báo rõ.
- Thành công → `/checkout/[orderId]`.

### `/checkout/[orderId]` — Thanh toán

- Fetch `GET /orders/{id}`; hiển thị items, tổng, trạng thái.
- Countdown = `expires_at - server_time`, đo bằng `performance.now()`; hiệu chỉnh offset; không dùng giờ máy khách.
- Hết giờ: khóa nút, báo "Hết thời gian giữ chỗ", nút chọn lại.
- Tự tạo QR thanh toán từ `POST /orders/{id}/pay`; quét QR mở `/mock-gateway#t=...` trên điện thoại.
- Nút "Thanh toán" vẫn mở cổng thanh toán trực tiếp.
- "Hủy đơn" → `POST /orders/{id}/cancel`, xác nhận, về `/seats`.
- Sau cổng: poll `GET /orders/{id}` mỗi 2 s đến khi khác `pending` hoặc 30 s.
- `paid` → `/tickets/[orderId]`; `needs_refund` → thông báo liên hệ BTC.

### `/mock-gateway` — Cổng thanh toán

- Đọc pay token từ hash; xóa hash.
- **Lưu `orderId` vào `sessionStorage` trước khi redirect** để quay lại `/checkout/[orderId]` sau khi hoàn tất (pay token chỉ mang `oid`, không đưa order id vào URL công khai).
- 4 lựa chọn: Thành công, Thất bại, Thành công trễ (nhập giây), Gửi lặp.
- Gọi `POST /mock-gateway/complete`; hiển thị trạng thái chờ; quay lại checkout.
- Banner "Bản thử nghiệm, không thu tiền thật".
- Nếu token hết hạn → thông báo đơn hết hạn.

### `/tickets/[orderId]` — Vé

- Đọc view token từ hash; lưu; xóa hash.
- Fetch `GET /orders/{id}/tickets` với view hoặc buyer token.
- Mỗi vé một thẻ: khu, hàng, số ghế, trạng thái.
- Trước `qr_reveal_at`: hiển thị thời điểm mở QR, không render QR.
- Sau reveal: render QR (thư viện `qrcode` hoặc `qrcode.react`); vé `used` làm mờ + nhãn "Đã soát".
- Nút tải QR? POC không cần; có thể in.
- Link từ email mở trực tiếp route này.

### `/my-tickets` — Vé của tôi

- Khách nhập email, nhận OTP, đổi lấy customer token 24h.
- Hiển thị đơn pending/paid/needs_refund, QR từng vé, trạng thái soát.
- Có gửi lại email vé (enqueue outbox), không cần tìm email cũ.

### `/staff/events` — Quản lý sự kiện

- Admin tạo sự kiện mới: tên, loại, ảnh bìa, mô tả, thời gian, trạng thái.
- Server tạo sẵn 6 khu A/B/C/D/VIP/GA + kho vé theo template.
- Danh sách hiển thị trạng thái, số vé, doanh số; đăng bán/tạm ẩn bằng PATCH.
- Link sang trang sự kiện và `/staff/stats?event=<id>`.

### `/staff/login` — Đăng nhập

- Username/password; `POST /staff/login`; lưu `staffToken`, `role`.
- 429 hiển thị chờ; lỗi chung không tiết lộ user tồn tại.
- `gate` → `/staff/scan`; `admin` → `/staff/stats`.

### `/staff/scan` — Soát vé

- Camera sau; thư viện QR client (đề xuất `@zxing/browser`; fallback `html5-qrcode`).
- Chọn cổng một lần (`G1`, `G2`...), lưu session.
- Gửi `POST /checkin` `{qr, gate, device_id}`; `device_id` sinh một lần mỗi thiết bị.
- Kết quả toàn màn hình 2 s: xanh `accepted`; đỏ kèm lý do; âm báo.
- `already_used`: hiển thị thời điểm + cổng lần đầu.
- Không quét lại cùng mã trong 3 s.
- Camera cần HTTPS; có ô dán mã thủ công để test.
- Không log QR.

### `/staff/stats` — Doanh số

- Chỉ role `admin`; `gate` bị chặn.
- Thẻ tổng: doanh thu, vé bán, đang giữ, còn lại, check-in, `needs_refund`.
- Bảng theo khu; tự refresh 5 s.
- Trạng thái loading/error/empty; số định dạng `vi-VN`.

## Sơ đồ ghế

### Cấp khu (`/seats`)

- SVG tự vẽ, không cần thư viện.
- 4 khán đài A–D quanh sân; VIP gần sân khấu; GA.
- Mỗi khu là vùng bấm có `aria-label`, giá, còn lại.
- Khu hết vé `disabled`, opacity thấp nhưng vẫn đọc được.

### Cấp ghế (`/seats/[zoneId]`)

- `<canvas>` để vẽ 10.000 ghế mượt; không render 10.000 DOM node.
- Kích thước ghế theo zoom; hit-test theo tọa độ; hỗ trợ chạm.
- Pan bằng kéo; zoom bằng pinch/wheel; nút zoom +/- cho accessibility.
- Legend: trống, đang chọn, không còn; thêm ký hiệu (viền/gạch) cho người mù màu.
- Selection là `Set<number>` tối đa 4; reconciliation khi refresh.
- Fallback form hàng + số ghế; validate theo dữ liệu zone.
- Không tải toàn bộ 50.000 ghế; chỉ zone hiện tại.

## Styling và thiết kế

- Tailwind + design tokens trong `globals.css` (màu, spacing, radius, typography).
- Mobile-first; breakpoint `sm/md/lg`; vùng chạm ≥ 44 px.
- Tương phản WCAG AA; focus ring rõ; không chỉ dùng màu.
- Component primitive: Button, Input, Field, Dialog, Badge, Skeleton, Alert, Tabs.
- Không dùng UI library nặng nếu không cần; ưu tiên HTML/Tailwind.
- Số tiền: `Intl.NumberFormat("vi-VN")` + `₫`.
- Thời gian: `Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })`.
- Countdown dùng `<time>` + `aria-live="polite"` khi còn < 60 s.

## Trạng thái và lỗi

Mỗi màn hình có 4 trạng thái: loading (skeleton), error (thông điệp + retry), empty, success.
- Lỗi mạng: thông điệp tiếng Việt + nút thử lại.
- 401: xóa token liên quan, chuyển `/verify`.
- 403 `NOT_ADMITTED`: `/queue`.
- 403 `SALE_NOT_OPEN`: hiển thị giờ mở bán.
- 404: "Không tìm thấy" + về trang chủ.
- 429: hiển thị thời gian chờ từ `Retry-After`.
- 503: "Hệ thống đang bận, thử lại sau" + retry.
- Không hiển thị stack/SQL/error code thô.

## Hiệu năng

| Mục | Mục tiêu |
|---|---|
| LCP trang chủ | < 2,5 s trên 4G |
| JS ban đầu | < 200 KB gzip cho route chính (đề xuất) |
| Seat map 10k | 60 fps khi pan/zoom trên điện thoại tầm trung |
| Poll | queue 5 s ± 1 s; seat 10 s; checkout 2 s; stats 5 s |
| Ảnh | `next/image`, AVIF/WebP |
| Font | `next/font`, subset tiếng Việt |
| QR scanner | dynamic import, chỉ tải ở `/staff/scan` |
| Cache | trang chủ revalidate 5 s; API seat cache 2 s |

Không dùng `useEffect` để fetch dữ liệu có thể fetch ở Server Component. Không poll khi tab ẩn ở checkout/stats (trừ queue theo đặc tả).

## Bảo mật FE

- Token trong `sessionStorage` (POC); không cookie → không CSRF.
- View/pay token trong hash; xóa ngay sau khi đọc.
- Không đưa secret vào `NEXT_PUBLIC_*`.
- CSP: chỉ script self + Next; cấu hình ở Caddy hoặc `next.config` headers; không `unsafe-eval` ở production.
- `Referrer-Policy: no-referrer` (Caddy).
- Không log token/OTP/QR; không gửi token qua query.
- Sanitize nội dung email/HTML nếu render; POC chỉ render text.

## Testing

- Vitest: format tiền/thời gian, error mapping, session, selection/reconciliation, countdown offset, type guard seat.
- React Testing Library: form OTP, nút disable, trạng thái lỗi.
- Playwright: luồng mua → email → vé → soát → soát lại; queue reload; checkout hết hạn; staff role.
- Không snapshot toàn trang; test hành vi.
- `pnpm lint`, `pnpm tsc --noEmit`, `pnpm build` trong CI.

## Checklist Next.js profile

- [ ] App Router; không `pages/`.
- [ ] Server Component mặc định; `"use client"` có lý do.
- [ ] TS strict; không `any`; type sinh từ OpenAPI.
- [ ] Không fetch trực tiếp trong component khi đã có feature hook.
- [ ] Mọi màn hình có loading/error/empty.
- [ ] 360 px; 44 px; keyboard; contrast.
- [ ] Tiền/thời gian `vi-VN`/`Asia/Ho_Chi_Minh`.
- [ ] Token không vào URL/log; hash được xóa.
- [ ] QR scanner dynamic import; camera cần HTTPS.
- [ ] `pnpm build` standalone thành công; bundle không tăng bất thường.
- [ ] E2E xanh trên compose.

## Anti-patterns cấm

- Render 10.000 ghế bằng DOM.
- Lưu token trong `localStorage` cho buyer (POC dùng sessionStorage).
- Gọi API từ Client Component bằng URL tuyệt đối hardcode.
- Tự định nghĩa type trùng OpenAPI.
- Dùng giờ máy khách để tính hạn giữ chỗ.
- Poll không có backoff.
- Hiển thị mã lỗi thô/SQL cho người dùng.
- Import `@zxing/browser` vào layout toàn cục.

## Loading UX

- Route/client pages dùng skeleton shimmer, không hiện câu “Đang tải…” trên UI.
- Queue/loading dùng spinner + skeleton; trạng thái admitted chỉ hiện spinner ngắn.
- Checkout/payment QR: skeleton/spinner khi tạo QR; lỗi mạng tạm thời chỉ hiện sau 2 lần lỗi liên tiếp và tự xóa khi poll thành công.
- Mock gateway chờ đọc pay token xong mới kiểm tra hợp lệ, tránh flash “phiên không hợp lệ”.
