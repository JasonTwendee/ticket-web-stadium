use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::DomainResult;
use crate::model::StatsZone;

pub struct Stats {
    pub revenue: i64,
    pub needs_refund_orders: i64,
    pub duplicate_scans: i64,
    pub zones: Vec<StatsZone>,
}

pub async fn admin_stats(conn: &mut PgConnection, event_id: Uuid) -> DomainResult<Stats> {
    let revenue = sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(sum(total),0)::bigint FROM orders WHERE event_id=$1 AND status='paid'",
    )
    .bind(event_id)
    .fetch_one(&mut *conn)
    .await?;

    let needs_refund_orders = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM orders WHERE event_id=$1 AND status='needs_refund'",
    )
    .bind(event_id)
    .fetch_one(&mut *conn)
    .await?;

    let duplicate_scans = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT count(*)::bigint
        FROM checkins c
        JOIN tickets t ON t.id = c.ticket_id
        JOIN inventory i ON i.id = t.inventory_id
        JOIN zones z ON z.id = i.zone_id
        WHERE z.event_id = $1 AND c.result = 'already_used'
        "#,
    )
    .bind(event_id)
    .fetch_one(&mut *conn)
    .await?;

    let zones = sqlx::query_as::<_, StatsZone>(
        r#"
        SELECT z.code,
               count(*) FILTER (WHERE i.status='sold')::bigint      AS sold,
               count(*) FILTER (WHERE i.status='held')::bigint      AS held,
               count(*) FILTER (WHERE i.status='available')::bigint AS available,
               count(t.id) FILTER (WHERE t.status='used')::bigint   AS checked_in
        FROM zones z
        JOIN inventory i ON i.zone_id = z.id
        LEFT JOIN tickets t ON t.inventory_id = i.id
        WHERE z.event_id = $1
        GROUP BY z.id, z.code
        ORDER BY z.code
        "#,
    )
    .bind(event_id)
    .fetch_all(conn)
    .await?;

    Ok(Stats {
        revenue,
        needs_refund_orders,
        duplicate_scans,
        zones,
    })
}
