-- Rich event content for the public event page and staff editor.
-- Kept on the event row so a tenant can run many shows with independent content.

ALTER TABLE events
    ADD COLUMN lineup           JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN gallery          JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN faq              JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN organizer        TEXT,
    ADD COLUMN doors_open_at    TIMESTAMPTZ,
    ADD COLUMN duration_minutes INT CHECK (duration_minutes IS NULL OR duration_minutes > 0),
    ADD COLUMN age_limit        INT CHECK (age_limit IS NULL OR age_limit >= 0),
    ADD COLUMN terms            TEXT;
