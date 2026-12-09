# Kế hoạch triển khai

Kế hoạch chi tiết để biến đặc tả `ticketing-poc-docs/` thành hệ thống chạy được, chuẩn hóa **Rust profile (BE)** và **Next.js profile (FE)**.

## Cách đọc

| File | Nội dung |
|---|---|
| [`00-master-plan.md`](00-master-plan.md) | Tổng kế hoạch: mục tiêu, phase, dependency, gate, risk, nhân sự |
| [`01-foundation.md`](01-foundation.md) | T01–T04: repo, DB/seed, API nền, trang sự kiện |
| [`02-backend-rust.md`](02-backend-rust.md) | T02/T03/T05/T07/T08/T09/T10/T11/T12/T13/T14 chi tiết BE |
| [`03-frontend-nextjs.md`](03-frontend-nextjs.md) | T04/T06/T08/T09/T10/T11/T13/T14/T15 chi tiết FE |
| [`04-data-and-contracts.md`](04-data-and-contracts.md) | Migration, seed, OpenAPI, type generation, contract tests |
| [`05-infra-devops.md`](05-infra-devops.md) | Dockerfile, compose, Caddy, CI, env, deploy, backup |
| [`06-security-and-rate-limiting.md`](06-security-and-rate-limiting.md) | Security checklist, rate limit, secret, CSP |
| [`07-testing-and-load.md`](07-testing-and-load.md) | Unit/integration/E2E/k6, IT matrix, report |
| [`08-operations-and-demo.md`](08-operations-and-demo.md) | Observability, runbook, demo, release |
| [`09-decisions-and-risks.md`](09-decisions-and-risks.md) | Decision log, open questions, risk register |

## Task ID

Giữ task gốc `T01`–`T18` để truy vết `ticketing-poc-docs/docs/10-tasks.md`. Chia nhỏ thành `Txx.y`.

| Gốc | Phase | File chi tiết |
|---|---|---|
| T01–T04 | P0/P1 | `01-foundation.md` |
| T02, T03, T05, T07–T14 | P1–P4 | `02-backend-rust.md` |
| T04, T06, T08–T15 | P1–P5 | `03-frontend-nextjs.md` |
| T15–T17 | P4–P5 | `07-testing-and-load.md` |
| T18 | P6 | `08-operations-and-demo.md` |

## Trạng thái

| Artifact | Trạng thái |
|---|---|
| Đặc tả | ✅ |
| Tài liệu hệ thống | ✅ |
| Kế hoạch chi tiết | ✅ |
| Phase plan | ✅ `docs/codexminimal/plans/2026-12-08-ticketing-poc-phase-plan.md` |
| Tracker | ✅ `docs/codexminimal/trackers/2026-12-08-ticketing-poc-tracker.md` |
| Code | ❌ Bắt đầu ở T01 |

## Nguyên tắc thực thi

1. **Một phase một lần giao.** Không nhảy phase khi gate chưa xanh.
2. **Test trước hoặc cùng lúc.** AC phải có test.
3. **Không mock DB cho tranh chấp.** PostgreSQL/Redis thật.
4. **Review người ở T07 và T09.** Bắt buộc.
5. **Không đổi stack/schema phá vỡ** khi chưa được duyệt.
6. **Cập nhật tracker + current-work** sau mỗi task.
7. **Báo cáo trung thực:** test chưa chạy/không đạt phải ghi rõ.

## Cấu trúc phase

```mermaid
flowchart LR
  P0[P0 Nền tảng<br/>T01-T04] --> P1[P1 Giữ chỗ<br/>T05-T08]
  P1 --> P2[P2 Thanh toán & vé<br/>T09-T10]
  P2 --> P3[P3 Queue, soát vé, stats<br/>T11-T15]
  P3 --> P4[P4 Tải & tối ưu<br/>T16-T17]
  P4 --> P5[P5 Demo<br/>T18]
```

Chi tiết dependency từng task ở `00-master-plan.md` và phase plan.
