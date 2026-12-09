-- Multi-tenant event catalogue for the My Dinh ticketing site.
-- A tenant represents one organiser/venue storefront. Events belong to a tenant,
-- staff accounts are scoped to a tenant, and every event keeps its own zones and
-- inventory so a single deployment can list many shows safely.

CREATE TABLE tenants (
    id          UUID PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO tenants (id, slug, name)
VALUES ('00000000-0000-7000-8000-000000000010', 'my-dinh', 'Sân vận động Quốc gia Mỹ Đình')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE events
    ADD COLUMN tenant_id    UUID NOT NULL DEFAULT '00000000-0000-7000-8000-000000000010'
                            REFERENCES tenants(id),
    ADD COLUMN slug         TEXT,
    ADD COLUMN description  TEXT,
    ADD COLUMN poster_url   TEXT,
    ADD COLUMN category     TEXT,
    ADD COLUMN status       TEXT NOT NULL DEFAULT 'draft'
                            CHECK (status IN ('draft', 'published', 'archived')),
    ADD COLUMN published_at TIMESTAMPTZ;

-- Existing event data belongs to the My Dinh tenant and stays visible.
UPDATE events
SET tenant_id = '00000000-0000-7000-8000-000000000010',
    slug = COALESCE(slug, 'su-kien-' || replace(id::text, '-', '')),
    description = COALESCE(description, 'Một đêm nhạc tại sân vận động Quốc gia Mỹ Đình.'),
    poster_url = COALESCE(poster_url, '/images/my-dinh-hero.jpg'),
    category = COALESCE(category, 'Âm nhạc'),
    status = 'published',
    published_at = COALESCE(published_at, now());

ALTER TABLE staff_users
    ADD COLUMN tenant_id UUID NOT NULL DEFAULT '00000000-0000-7000-8000-000000000010'
                         REFERENCES tenants(id);

CREATE UNIQUE INDEX events_tenant_slug ON events (tenant_id, slug) WHERE slug IS NOT NULL;
CREATE INDEX events_public_listing ON events (tenant_id, status, starts_at);
CREATE INDEX staff_users_tenant ON staff_users (tenant_id);
