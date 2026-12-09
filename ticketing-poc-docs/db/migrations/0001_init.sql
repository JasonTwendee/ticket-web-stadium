CREATE TABLE events (
    id             UUID PRIMARY KEY,
    name           TEXT        NOT NULL,
    venue          TEXT        NOT NULL,
    starts_at      TIMESTAMPTZ NOT NULL,
    sale_opens_at  TIMESTAMPTZ NOT NULL,
    qr_reveal_at   TIMESTAMPTZ NOT NULL
);

CREATE TABLE zones (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    UUID   NOT NULL REFERENCES events(id),
    code        TEXT   NOT NULL,
    name        TEXT   NOT NULL,
    kind        TEXT   NOT NULL CHECK (kind IN ('seated', 'standing')),
    price       BIGINT NOT NULL CHECK (price >= 0),
    sort_order  INT    NOT NULL DEFAULT 0,
    UNIQUE (event_id, code)
);

CREATE TABLE orders (
    id               UUID PRIMARY KEY,
    event_id         UUID   NOT NULL REFERENCES events(id),
    zone_id          BIGINT NOT NULL REFERENCES zones(id),
    email            TEXT   NOT NULL,
    phone            TEXT   NOT NULL,
    status           TEXT   NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'paid', 'expired', 'cancelled', 'needs_refund')),
    quantity         INT    NOT NULL CHECK (quantity BETWEEN 1 AND 4),
    total            BIGINT NOT NULL CHECK (total >= 0),
    idempotency_key  TEXT   NOT NULL,
    request_hash     TEXT   NOT NULL,
    expires_at       TIMESTAMPTZ NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at          TIMESTAMPTZ,
    UNIQUE (email, idempotency_key)
);
CREATE INDEX orders_pending_expiry ON orders (expires_at) WHERE status = 'pending';

CREATE TABLE inventory (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    zone_id      BIGINT NOT NULL REFERENCES zones(id),
    row_label    TEXT   NOT NULL,
    seat_number  INT    NOT NULL,
    status       TEXT   NOT NULL DEFAULT 'available'
                 CHECK (status IN ('available', 'held', 'sold')),
    order_id     UUID   REFERENCES orders(id),
    UNIQUE (zone_id, row_label, seat_number),
    CHECK ((status = 'available') = (order_id IS NULL))
);
CREATE INDEX inventory_available ON inventory (zone_id, id) WHERE status = 'available';
CREATE INDEX inventory_order ON inventory (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE order_items (
    order_id      UUID   NOT NULL REFERENCES orders(id),
    inventory_id  BIGINT NOT NULL REFERENCES inventory(id),
    price         BIGINT NOT NULL CHECK (price >= 0),
    PRIMARY KEY (order_id, inventory_id)
);

CREATE TABLE purchase_quota (
    event_id  UUID NOT NULL REFERENCES events(id),
    email     TEXT NOT NULL,
    quantity  INT  NOT NULL CHECK (quantity BETWEEN 0 AND 4),
    PRIMARY KEY (event_id, email)
);

CREATE TABLE payments (
    id               UUID PRIMARY KEY,
    order_id         UUID   NOT NULL REFERENCES orders(id),
    provider_txn_id  TEXT   NOT NULL UNIQUE,
    amount           BIGINT NOT NULL,
    status           TEXT   NOT NULL
                     CHECK (status IN ('succeeded', 'failed', 'duplicate', 'amount_mismatch')),
    raw_payload      JSONB  NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
    id            UUID PRIMARY KEY,
    order_id      UUID   NOT NULL REFERENCES orders(id),
    inventory_id  BIGINT NOT NULL REFERENCES inventory(id),
    status        TEXT   NOT NULL DEFAULT 'valid'
                  CHECK (status IN ('valid', 'used', 'revoked')),
    issued_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    used_at       TIMESTAMPTZ
);
CREATE UNIQUE INDEX tickets_one_live_per_seat ON tickets (inventory_id)
    WHERE status IN ('valid', 'used');
CREATE INDEX tickets_order ON tickets (order_id);

CREATE TABLE staff_users (
    id             UUID PRIMARY KEY,
    username       TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    role           TEXT NOT NULL CHECK (role IN ('admin', 'gate'))
);

CREATE TABLE checkins (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id   UUID REFERENCES tickets(id),
    staff_id    UUID NOT NULL REFERENCES staff_users(id),
    gate        TEXT NOT NULL,
    device_id   TEXT NOT NULL,
    result      TEXT NOT NULL CHECK (result IN
                ('accepted', 'already_used', 'revoked', 'invalid_signature', 'wrong_event', 'not_found')),
    scanned_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX checkins_ticket ON checkins (ticket_id);

CREATE TABLE outbox (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kind             TEXT  NOT NULL CHECK (kind IN ('tickets_issued', 'needs_refund')),
    payload          JSONB NOT NULL,
    attempts         INT   NOT NULL DEFAULT 0,
    next_attempt_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at          TIMESTAMPTZ,
    last_error       TEXT
);
CREATE INDEX outbox_due ON outbox (next_attempt_at) WHERE sent_at IS NULL;
