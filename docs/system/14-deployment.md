# 14. Deployment — xauusd-bot (Tailscale Funnel)

Mô hình này lấy ý tưởng từ `geo-audit`: build image ở CI, đưa image lên host, chạy Docker Compose, để reverse proxy + Tailscale Funnel lo TLS. Khác biệt: app ticketing có 2 image (`api`, `web`) và thêm Postgres/Redis/Mailpit.

## Kiến trúc

```text
GitHub main
  ├─ ci.yml                cargo test + pnpm lint/tsc/test/build
  └─ build-images.yml      GHCR: ticket-web-stadium-api, ticket-web-stadium-web
                                      │
                                      ▼
xauusd-bot (host Docker)
  docker compose -f infra/docker-compose.deploy.yml
    ├─ caddy     127.0.0.1:8088 -> :80
    ├─ web       :3000
    ├─ server    :8080
    ├─ worker
    ├─ postgres  internal only
    ├─ redis     internal only
    └─ mailpit   127.0.0.1:8025
                                      │
                                      ▼
Tailscale Funnel :8443 -> 127.0.0.1:8088
https://xauusd-bot.tailec308e.ts.net:8443
```

App xauusd hiện tại ở Funnel `:443` → `:3000` **không bị thay đổi**.

## File

| File | Mục đích |
|---|---|
| `infra/docker-compose.deploy.yml` | Compose production trên server, dùng image có sẵn |
| `infra/Caddyfile.deploy` | Reverse proxy `/api/*` → server, còn lại → web |
| `infra/.env.deploy.example` | Mẫu secret/env, copy thành `infra/.env` trên server |
| `.github/workflows/build-images.yml` | Build + push 2 image lên GHCR |

## 1. Build image

Tự động: push `main` → workflow `build-images` push:

```text
ghcr.io/jasontwendee/ticket-web-stadium-api:latest
ghcr.io/jasontwendee/ticket-web-stadium-api:sha-xxxxxxx
ghcr.io/jasontwendee/ticket-web-stadium-web:latest
ghcr.io/jasontwendee/ticket-web-stadium-web:sha-xxxxxxx
```

GHCR package mặc định private. Trên server cần đăng nhập `ghcr.io` bằng PAT có `read:packages` (server hiện đã có `~/.docker/config.json` cho `ghcr.io`), hoặc chuyển package sang public.

Nếu chưa dùng GHCR, có thể build local rồi chuyển image:

```bash
docker build -f api/Dockerfile -t ticketing-api:latest .
docker build -f web/Dockerfile \
  --build-arg NEXT_PUBLIC_EVENT_ID=00000000-0000-7000-8000-000000000001 \
  -t ticketing-web:latest .

docker save ticketing-api:latest | ssh xauusd-bot 'docker load'
docker save ticketing-web:latest | ssh xauusd-bot 'docker load'
```

## 2. Chuẩn bị host

```bash
ssh xauusd-bot
mkdir -p /home/jason/ticket-web-stadium/infra
```

Copy `infra/docker-compose.deploy.yml`, `infra/Caddyfile.deploy`, `infra/.env.deploy.example` lên `/home/jason/ticket-web-stadium/infra/`, sau đó:

```bash
cd /home/jason/ticket-web-stadium/infra
cp .env.deploy.example .env
chmod 600 .env
# điền secret thật:
# POSTGRES_PASSWORD, JWT_SECRET, WEBHOOK_SECRET, OTP_SECRET,
# QR_SIGNING_KEY, SEED_ADMIN_PASSWORD, SEED_GATE_PASSWORD
```

`PUBLIC_URL` phải là URL public thật:

```env
PUBLIC_URL=https://xauusd-bot.tailec308e.ts.net:8443
EMAIL_QR_EARLY=true
```

## 3. Chạy stack

```bash
cd /home/jason/ticket-web-stadium/infra

# Nếu dùng GHCR: bật TICKETING_API_IMAGE / TICKETING_WEB_IMAGE trong .env
docker compose -f docker-compose.deploy.yml pull
docker compose -f docker-compose.deploy.yml up -d

# Nếu dùng image local đã load:
docker compose -f docker-compose.deploy.yml up -d
```

Lần đầu chạy migration + seed:

```bash
docker compose -f docker-compose.deploy.yml exec -T server /usr/local/bin/server migrate
docker compose -f docker-compose.deploy.yml exec -T server /usr/local/bin/server seed
```

Kiểm tra:

```bash
curl -s http://127.0.0.1:8088/ | head
curl -s http://127.0.0.1:8088/api/v1/events
docker compose -f docker-compose.deploy.yml ps
```

## 4. Tailscale Funnel

Giữ nguyên Funnel 443 hiện tại; thêm 8443:

```bash
tailscale funnel --bg --https=8443 8088
tailscale funnel status
```

Kỳ vọng:

```text
https://xauusd-bot.tailec308e.ts.net:8443
```

Kiểm tra từ máy ngoài:

```bash
curl -I https://xauusd-bot.tailec308e.ts.net:8443/
```

Nếu Funnel 8443 bị chặn bởi tailnet policy, dùng tạm `tailscale serve` (chỉ trong tailnet) hoặc SSH tunnel.

## 5. Email / Mailpit

Deploy demo dùng `SMTP_HOST=mailpit`; email vé nằm trong Mailpit, không ra hộp thư thật.

Mailpit demo được public qua Funnel `:10000` và bảo vệ bằng Basic Auth:

```text
https://xauusd-bot.tailec308e.ts.net:10000
user/password: lấy từ MAILPIT_UI_AUTH trong infra/.env
```

Lệnh tương ứng:

```bash
tailscale funnel --bg --https=10000 8025
```

Hoặc SSH tunnel:

```bash
ssh -L 8025:127.0.0.1:8025 xauusd-bot
# mở http://127.0.0.1:8025
```

Khi có SMTP thật, sửa `infra/.env`:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=...
SMTP_PASSWORD=...
SMTP_TLS=true
MAIL_FROM="Vé Mỹ Đình <noreply@your-domain>"
ADMIN_EMAIL=hotro@your-domain
```

Rồi restart server + worker:

```bash
docker compose -f docker-compose.deploy.yml up -d server worker
```

## 6. Update / rollback

```bash
cd /home/jason/ticket-web-stadium/infra

# GHCR latest
docker compose -f docker-compose.deploy.yml pull
docker compose -f docker-compose.deploy.yml up -d

# GHCR theo SHA
TICKETING_API_IMAGE=ghcr.io/jasontwendee/ticket-web-stadium-api:sha-abc1234 \
TICKETING_WEB_IMAGE=ghcr.io/jasontwendee/ticket-web-stadium-web:sha-abc1234 \
docker compose -f docker-compose.deploy.yml up -d
```

Migration chỉ chạy một lần cho mỗi version; migration mới là additive.

## 7. Backup

```bash
cd /home/jason/ticket-web-stadium/infra
mkdir -p backups
docker run --rm \
  -v ticket-web-stadium_ticket_pg_data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf /backup/pg-data-$(date +%F-%H%M).tgz -C /data .
```

Volume name có thể đổi theo Compose project; kiểm tra `docker volume ls | grep ticket`.

## 8. Lưu ý bảo mật

- Không mở `5432`, `6379`, `8080`, `3000`, `8025` ra Internet.
- Chỉ Caddy `127.0.0.1:8088` + Funnel `:8443`.
- `.env` nằm trên host, `chmod 600`, không commit.
- Không dùng chung volume/app với `xauusd-bot`.
- Khi chuyển SMTP thật, kiểm tra SPF/DKIM/DMARC của domain gửi.
