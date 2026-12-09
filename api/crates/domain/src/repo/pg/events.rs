use chrono::{DateTime, Utc};
use serde_json::Value;
use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::{DomainError, DomainResult};
use crate::model::{AdminEventRow, EventRow, EventSummaryRow, SeatRow, ZoneRow, ZoneView};

pub const DEFAULT_TENANT_ID: Uuid = Uuid::from_u128(0x00000000_0000_7000_8000_000000000010);
pub const DEFAULT_TENANT_SLUG: &str = "my-dinh";

#[derive(Debug, Clone, Copy)]
pub struct ZoneTemplate {
    pub code: &'static str,
    pub name: &'static str,
    pub kind: &'static str,
    pub rows: i32,
    pub seats_per_row: i32,
    pub price: i64,
}

pub const DEFAULT_ZONES: &[ZoneTemplate] = &[
    ZoneTemplate {
        code: "A",
        name: "Khán đài A",
        kind: "seated",
        rows: 40,
        seats_per_row: 250,
        price: 2_500_000,
    },
    ZoneTemplate {
        code: "B",
        name: "Khán đài B",
        kind: "seated",
        rows: 40,
        seats_per_row: 250,
        price: 2_000_000,
    },
    ZoneTemplate {
        code: "C",
        name: "Khán đài C",
        kind: "seated",
        rows: 30,
        seats_per_row: 300,
        price: 1_200_000,
    },
    ZoneTemplate {
        code: "D",
        name: "Khán đài D",
        kind: "seated",
        rows: 30,
        seats_per_row: 300,
        price: 1_200_000,
    },
    ZoneTemplate {
        code: "VIP",
        name: "Đứng VIP",
        kind: "standing",
        rows: 1,
        seats_per_row: 2_000,
        price: 4_000_000,
    },
    ZoneTemplate {
        code: "GA",
        name: "Đứng GA",
        kind: "standing",
        rows: 1,
        seats_per_row: 10_000,
        price: 1_800_000,
    },
];

pub struct NewEvent<'a> {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub slug: &'a str,
    pub name: &'a str,
    pub description: &'a str,
    pub poster_url: &'a str,
    pub category: &'a str,
    pub venue: &'a str,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub qr_reveal_at: DateTime<Utc>,
    pub status: &'a str,
    pub zones: &'a [ZoneTemplate],
    pub lineup: Value,
    pub gallery: Value,
    pub faq: Value,
    pub organizer: Option<&'a str>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<&'a str>,
}

pub async fn get_event(conn: &mut PgConnection, event_id: Uuid) -> DomainResult<EventRow> {
    sqlx::query_as::<_, EventRow>(
        r#"
        SELECT id, tenant_id, slug, name, description, poster_url, category,
               venue, starts_at, sale_opens_at, qr_reveal_at, status, published_at,
               lineup, gallery, faq, organizer, doors_open_at, duration_minutes,
               age_limit, terms
        FROM events
        WHERE id = $1
        "#,
    )
    .bind(event_id)
    .fetch_optional(conn)
    .await?
    .ok_or(DomainError::NotFound)
}

pub async fn get_event_for_tenant(
    conn: &mut PgConnection,
    event_id: Uuid,
    tenant_id: Uuid,
) -> DomainResult<Option<EventRow>> {
    let row = sqlx::query_as::<_, EventRow>(
        r#"
        SELECT id, tenant_id, slug, name, description, poster_url, category,
               venue, starts_at, sale_opens_at, qr_reveal_at, status, published_at,
               lineup, gallery, faq, organizer, doors_open_at, duration_minutes,
               age_limit, terms
        FROM events
        WHERE id = $1 AND tenant_id = $2
        "#,
    )
    .bind(event_id)
    .bind(tenant_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn tenant_id_by_slug(conn: &mut PgConnection, slug: &str) -> DomainResult<Option<Uuid>> {
    let id = sqlx::query_scalar::<_, Uuid>("SELECT id FROM tenants WHERE slug = $1")
        .bind(slug)
        .fetch_optional(conn)
        .await?;
    Ok(id)
}

pub async fn list_published_events(
    conn: &mut PgConnection,
    tenant_id: Uuid,
) -> DomainResult<Vec<EventSummaryRow>> {
    let rows = sqlx::query_as::<_, EventSummaryRow>(
        r#"
        SELECT e.id, e.slug, e.name, e.description, e.poster_url, e.category,
               e.venue, e.starts_at, e.sale_opens_at,
               COALESCE(MIN(z.price), 0)::bigint AS min_price,
               COALESCE(SUM((
                   SELECT count(*) FROM inventory i
                   WHERE i.zone_id = z.id AND i.status = 'available'
               )), 0)::bigint AS available
        FROM events e
        LEFT JOIN zones z ON z.event_id = e.id
        WHERE e.tenant_id = $1 AND e.status = 'published'
        GROUP BY e.id
        ORDER BY e.starts_at ASC, e.id ASC
        "#,
    )
    .bind(tenant_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn list_queue_events(conn: &mut PgConnection) -> DomainResult<Vec<Uuid>> {
    let rows = sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT id
        FROM events
        WHERE status = 'published' AND sale_opens_at <= now()
        ORDER BY starts_at ASC
        "#,
    )
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn list_admin_events(
    conn: &mut PgConnection,
    tenant_id: Uuid,
) -> DomainResult<Vec<AdminEventRow>> {
    let rows = sqlx::query_as::<_, AdminEventRow>(
        r#"
        SELECT e.id, e.slug, e.name, e.description, e.poster_url, e.category,
               e.venue, e.starts_at, e.sale_opens_at, e.qr_reveal_at, e.status,
               e.published_at, e.lineup, e.gallery, e.faq, e.organizer,
               e.doors_open_at, e.duration_minutes, e.age_limit, e.terms,
               count(z.id)::bigint AS zones,
               COALESCE(SUM((
                   SELECT count(*) FROM inventory i
                   WHERE i.zone_id = z.id AND i.status = 'available'
               )), 0)::bigint AS available,
               COALESCE(SUM((
                   SELECT count(*) FROM inventory i
                   WHERE i.zone_id = z.id AND i.status = 'sold'
               )), 0)::bigint AS sold
        FROM events e
        LEFT JOIN zones z ON z.event_id = e.id
        WHERE e.tenant_id = $1 AND e.slug IS NOT NULL
        GROUP BY e.id
        ORDER BY e.starts_at DESC, e.id DESC
        "#,
    )
    .bind(tenant_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn create_event(conn: &mut PgConnection, input: &NewEvent<'_>) -> DomainResult<()> {
    sqlx::query(
        r#"
        INSERT INTO events (
            id, tenant_id, slug, name, description, poster_url, category, venue,
            starts_at, sale_opens_at, qr_reveal_at, status, published_at,
            lineup, gallery, faq, organizer, doors_open_at, duration_minutes,
            age_limit, terms
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
                CASE WHEN $12 = 'published' THEN now() ELSE NULL END,
                $13,$14,$15,$16,$17,$18,$19,$20)
        "#,
    )
    .bind(input.id)
    .bind(input.tenant_id)
    .bind(input.slug)
    .bind(input.name)
    .bind(input.description)
    .bind(input.poster_url)
    .bind(input.category)
    .bind(input.venue)
    .bind(input.starts_at)
    .bind(input.sale_opens_at)
    .bind(input.qr_reveal_at)
    .bind(input.status)
    .bind(&input.lineup)
    .bind(&input.gallery)
    .bind(&input.faq)
    .bind(input.organizer)
    .bind(input.doors_open_at)
    .bind(input.duration_minutes)
    .bind(input.age_limit)
    .bind(input.terms)
    .execute(&mut *conn)
    .await?;

    for (sort_order, zone) in input.zones.iter().enumerate() {
        let zone_id = sqlx::query_scalar::<_, i64>(
            r#"
            INSERT INTO zones (event_id, code, name, kind, price, sort_order)
            VALUES ($1,$2,$3,$4,$5,$6)
            RETURNING id
            "#,
        )
        .bind(input.id)
        .bind(zone.code)
        .bind(zone.name)
        .bind(zone.kind)
        .bind(zone.price)
        .bind(sort_order as i32)
        .fetch_one(&mut *conn)
        .await?;

        if zone.kind == "seated" {
            sqlx::query(
                r#"
                INSERT INTO inventory (zone_id, row_label, seat_number)
                SELECT $1, 'R' || lpad(g::text, 2, '0'), s
                FROM generate_series(1, $2) g
                CROSS JOIN generate_series(1, $3) s
                "#,
            )
            .bind(zone_id)
            .bind(zone.rows)
            .bind(zone.seats_per_row)
            .execute(&mut *conn)
            .await?;
        } else {
            sqlx::query(
                r#"
                INSERT INTO inventory (zone_id, row_label, seat_number)
                SELECT $1, 'GA', g FROM generate_series(1, $2) g
                "#,
            )
            .bind(zone_id)
            .bind(zone.seats_per_row)
            .execute(&mut *conn)
            .await?;
        }
    }

    Ok(())
}

pub struct EventUpdate<'a> {
    pub name: &'a str,
    pub description: Option<&'a str>,
    pub poster_url: Option<&'a str>,
    pub category: Option<&'a str>,
    pub venue: &'a str,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub qr_reveal_at: DateTime<Utc>,
    pub status: &'a str,
    pub lineup: &'a Value,
    pub gallery: &'a Value,
    pub faq: &'a Value,
    pub organizer: Option<&'a str>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<&'a str>,
}

pub async fn update_event(
    conn: &mut PgConnection,
    tenant_id: Uuid,
    event_id: Uuid,
    input: &EventUpdate<'_>,
) -> DomainResult<Option<EventRow>> {
    let updated = sqlx::query_scalar::<_, Uuid>(
        r#"
        UPDATE events
        SET name = $3,
            description = $4,
            poster_url = $5,
            category = $6,
            venue = $7,
            starts_at = $8,
            sale_opens_at = $9,
            qr_reveal_at = $10,
            status = $11,
            published_at = CASE
                WHEN $11 = 'published' THEN COALESCE(published_at, now())
                ELSE published_at
            END,
            lineup = $12,
            gallery = $13,
            faq = $14,
            organizer = $15,
            doors_open_at = $16,
            duration_minutes = $17,
            age_limit = $18,
            terms = $19
        WHERE id = $1 AND tenant_id = $2
        RETURNING id
        "#,
    )
    .bind(event_id)
    .bind(tenant_id)
    .bind(input.name)
    .bind(input.description)
    .bind(input.poster_url)
    .bind(input.category)
    .bind(input.venue)
    .bind(input.starts_at)
    .bind(input.sale_opens_at)
    .bind(input.qr_reveal_at)
    .bind(input.status)
    .bind(input.lineup)
    .bind(input.gallery)
    .bind(input.faq)
    .bind(input.organizer)
    .bind(input.doors_open_at)
    .bind(input.duration_minutes)
    .bind(input.age_limit)
    .bind(input.terms)
    .fetch_optional(&mut *conn)
    .await?;

    if updated.is_none() {
        return Ok(None);
    }

    get_event_for_tenant(conn, event_id, tenant_id).await
}

pub async fn set_event_status(
    conn: &mut PgConnection,
    tenant_id: Uuid,
    event_id: Uuid,
    status: &str,
) -> DomainResult<Option<EventRow>> {
    let updated = sqlx::query_scalar::<_, Uuid>(
        r#"
        UPDATE events
        SET status = $3,
            published_at = CASE
                WHEN $3 = 'published' THEN COALESCE(published_at, now())
                ELSE published_at
            END
        WHERE id = $1 AND tenant_id = $2
        RETURNING id
        "#,
    )
    .bind(event_id)
    .bind(tenant_id)
    .bind(status)
    .fetch_optional(&mut *conn)
    .await?;

    if updated.is_none() {
        return Ok(None);
    }

    get_event_for_tenant(conn, event_id, tenant_id).await
}

pub async fn list_zones(conn: &mut PgConnection, event_id: Uuid) -> DomainResult<Vec<ZoneView>> {
    let rows = sqlx::query_as::<_, ZoneView>(
        r#"
        SELECT z.id, z.code, z.name, z.kind, z.price, z.sort_order,
               count(i.id) FILTER (WHERE i.status = 'available') AS available
        FROM zones z
        LEFT JOIN inventory i ON i.zone_id = z.id
        WHERE z.event_id = $1
        GROUP BY z.id, z.code, z.name, z.kind, z.price, z.sort_order
        ORDER BY z.sort_order, z.code
        "#,
    )
    .bind(event_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn get_zone(conn: &mut PgConnection, zone_id: i64) -> DomainResult<ZoneRow> {
    sqlx::query_as::<_, ZoneRow>(
        "SELECT id, event_id, code, name, kind, price, sort_order FROM zones WHERE id = $1",
    )
    .bind(zone_id)
    .fetch_optional(conn)
    .await?
    .ok_or(DomainError::NotFound)
}

pub async fn list_seats(conn: &mut PgConnection, zone_id: i64) -> DomainResult<Vec<SeatRow>> {
    let rows = sqlx::query_as::<_, SeatRow>(
        r#"
        SELECT id, row_label, seat_number,
               CASE WHEN status = 'available' THEN 1 ELSE 0 END AS available
        FROM inventory
        WHERE zone_id = $1
        ORDER BY id
        "#,
    )
    .bind(zone_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn count_available(conn: &mut PgConnection, zone_id: i64) -> DomainResult<i64> {
    let count = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory WHERE zone_id = $1 AND status = 'available'",
    )
    .bind(zone_id)
    .fetch_one(conn)
    .await?;
    Ok(count)
}
