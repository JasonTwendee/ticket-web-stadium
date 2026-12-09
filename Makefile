SHELL := /bin/bash
COMPOSE := docker compose -f infra/docker-compose.yml

.PHONY: up down logs ps migrate seed reset db-check test lint e2e load dev-api dev-worker dev-web build audit

up:
	$(COMPOSE) up --build -d --wait

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f --tail=200

ps:
	$(COMPOSE) ps

migrate:
	$(COMPOSE) exec -T server /usr/local/bin/server migrate

seed:
	$(COMPOSE) exec -T server /usr/local/bin/server seed

reset:
	$(COMPOSE) down -v
	$(COMPOSE) up --build -d --wait
	$(COMPOSE) exec -T server /usr/local/bin/server migrate
	$(COMPOSE) exec -T server /usr/local/bin/server seed

db-check:
	./scripts/db-check.sh

test:
	cd api && cargo test
	cd web && pnpm test

lint:
	cd api && cargo fmt --check && cargo clippy --workspace --all-targets -- -D warnings
	cd web && pnpm lint && pnpm tsc

build:
	cd api && cargo build --release
	cd web && pnpm build

e2e:
	cd web && pnpm e2e

load:
	cd loadtest && k6 run $(S).js

dev-api:
	cd api && cargo run -p server -- serve

dev-worker:
	cd api && cargo run -p worker

dev-web:
	cd web && pnpm dev

audit:
	cd api && cargo audit
	cd web && pnpm audit
