# Protected Files

Files/folders here must not be edited unless explicitly approved in the current task.

| Path | Nhóm | Lý do | Approval |
|---|---|---|---|
| `db/migrations/**` | Critical | Schema bất biến; sửa migration đã merge gây lệch dữ liệu | Bắt buộc |
| `api-spec/openapi.yaml` | Critical | Hợp đồng API công khai; FE sinh type từ đây | Bắt buộc |
| `DESIGN.md` | Critical | Nguồn design system/token của UI | Bắt buộc |
| `AGENTS.md` | Critical | Luật agent | Bắt buộc |
| `docs/ai/**` | Critical | Profile, rule registry, index | Bắt buộc |
| `infra/.env` | Sensitive | Secret thật | Không commit; sửa local được |
| `infra/.env.*` | Sensitive | Có thể chứa secret | Bắt buộc nếu không phải example |
| `infra/Caddyfile` | Sensitive | TLS/header/route công khai | Bắt buộc |
| `infra/docker-compose.yml` | Sensitive | Port/volume/secret wiring | Bắt buộc |
| `Cargo.lock` | Critical | Khóa phiên bản BE | Bắt buộc |
| `pnpm-lock.yaml` | Critical | Khóa phiên bản FE | Bắt buộc |
| `Makefile` | Critical | Hợp đồng lệnh chuẩn | Bắt buộc |
| `.github/workflows/**` | Critical | CI/CD | Bắt buộc |
| `ticketing-poc-docs/**` | Critical | Đặc tả gốc, chỉ đọc | Bắt buộc |
| `scripts/backup.sh`, `scripts/restore.sh` | Sensitive | Thao tác dữ liệu | Bắt buộc |

## Default Sensitive Areas

- `.env`, `.env.*`
- secret files, QR signing key, SMTP credentials
- deployment credentials, SSH keys
- production infra files
- `loadtest/REPORT.md` (có thể chứa IP/hostname)

## Approval Rule

1. Stop.
2. Explain why the change is needed.
3. Ask for explicit approval.
4. Record approval in the task/tracker.
5. Make the smallest change; do not reformat the file.

## Ghi chú

- `infra/.env.example` được sửa khi thêm biến, nhưng chỉ placeholder.
- Migration mới (`0002_...`) không bị chặn; chỉ migration đã merge.
- Khi OpenAPI đổi, cập nhật `docs/system/04-api-contracts.md` + type FE + route index cùng PR.
