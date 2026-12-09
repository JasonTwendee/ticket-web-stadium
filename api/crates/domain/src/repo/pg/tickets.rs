use chrono::{DateTime, Utc};
use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::DomainResult;
use crate::model::TicketView;

pub async fn list_tickets(
    conn: &mut PgConnection,
    order_id: Uuid,
) -> DomainResult<Vec<TicketView>> {
    let rows = sqlx::query_as::<_, TicketView>(
        r#"
        SELECT t.id, t.order_id, t.inventory_id, t.status, t.issued_at, t.used_at,
               z.name AS zone_name, i.row_label, i.seat_number
        FROM tickets t
        JOIN inventory i ON i.id = t.inventory_id
        JOIN zones z ON z.id = i.zone_id
        WHERE t.order_id = $1
        ORDER BY i.row_label, i.seat_number
        "#,
    )
    .bind(order_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn find_ticket_view(
    conn: &mut PgConnection,
    ticket_id: Uuid,
) -> DomainResult<Option<TicketView>> {
    let row = sqlx::query_as::<_, TicketView>(
        r#"
        SELECT t.id, t.order_id, t.inventory_id, t.status, t.issued_at, t.used_at,
               z.name AS zone_name, i.row_label, i.seat_number
        FROM tickets t
        JOIN inventory i ON i.id = t.inventory_id
        JOIN zones z ON z.id = i.zone_id
        WHERE t.id = $1
        "#,
    )
    .bind(ticket_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn mark_used(conn: &mut PgConnection, ticket_id: Uuid) -> DomainResult<bool> {
    let id = sqlx::query_scalar::<_, Uuid>(
        "UPDATE tickets SET status='used', used_at=now() WHERE id=$1 AND status='valid' RETURNING id",
    )
    .bind(ticket_id)
    .fetch_optional(conn)
    .await?;
    Ok(id.is_some())
}

pub async fn first_scan(
    conn: &mut PgConnection,
    ticket_id: Uuid,
) -> DomainResult<Option<(DateTime<Utc>, String)>> {
    let row = sqlx::query_as::<_, (DateTime<Utc>, String)>(
        "SELECT scanned_at, gate FROM checkins WHERE ticket_id=$1 AND result='accepted' ORDER BY scanned_at ASC LIMIT 1",
    )
    .bind(ticket_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn insert_checkin(
    conn: &mut PgConnection,
    ticket_id: Option<Uuid>,
    staff_id: Uuid,
    gate: &str,
    device_id: &str,
    result: &str,
) -> DomainResult<()> {
    sqlx::query(
        "INSERT INTO checkins (ticket_id, staff_id, gate, device_id, result) VALUES ($1,$2,$3,$4,$5)",
    )
    .bind(ticket_id)
    .bind(staff_id)
    .bind(gate)
    .bind(device_id)
    .bind(result)
    .execute(conn)
    .await?;
    Ok(())
}
