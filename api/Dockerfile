FROM rust:1-bookworm AS builder

WORKDIR /app
COPY api/Cargo.toml api/Cargo.lock ./api/
COPY api/crates ./api/crates
COPY db ./db

WORKDIR /app/api
ENV SQLX_OFFLINE=true
RUN cargo build --release -p server -p worker

FROM debian:bookworm-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates wget \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --create-home app

COPY --from=builder /app/api/target/release/server /usr/local/bin/server
COPY --from=builder /app/api/target/release/worker /usr/local/bin/worker

WORKDIR /app
USER app
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/server"]
