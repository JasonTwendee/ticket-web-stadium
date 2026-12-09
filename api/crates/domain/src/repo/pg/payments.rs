use serde_json::{json, Value};
use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::{DomainError, DomainResult};
use crate::model::{OrderRow, PaymentRow};
use crate::repo::pg::orders::{get_order_for_update, reserve_quota};
use crate::repo::pg::outbox;

#[derive(Clone)]
pub struct WebhookInput {
    pub provider_txn_id: String,
    pub order_id: Uuid,
    pub amount: i64,
    pub status: String,
    pub raw_payload: Value,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WebhookOutcome {
    Processed,
    Failed,
    AmountMismatch,
    Duplicate,
    Reclaimed,
    NeedsRefund,
}

pub async fn find_payment_by_txn(
    conn: &mut PgConnection,
    provider_txn_id: &str,
) -> DomainResult<Option<PaymentRow>> {
    let row = sqlx::query_as::<_, PaymentRow>(
        r#"
        SELECT id, order_id, provider_txn_id, amount, status, raw_payload, created_at
        FROM payments WHERE provider_txn_id = $1
        "#,
    )
    .bind(provider_txn_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

async fn insert_payment(
    conn: &mut PgConnection,
    order_id: Uuid,
    provider_txn_id: &str,
    amount: i64,
    status: &str,
    raw_payload: &Value,
) -> DomainResult<PaymentRow> {
    let row = sqlx::query_as::<_, PaymentRow>(
        r#"
        INSERT INTO payments (id, order_id, provider_txn_id, amount, status, raw_payload)
        VALUES ($1,$2,$3,$4,$5,$6)
        RETURNING id, order_id, provider_txn_id, amount, status, raw_payload, created_at
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(order_id)
    .bind(provider_txn_id)
    .bind(amount)
    .bind(status)
    .bind(raw_payload)
    .fetch_one(conn)
    .await?;
    Ok(row)
}

async fn set_status(conn: &mut PgConnection, order_id: Uuid, status: &str) -> DomainResult<()> {
    sqlx::query("UPDATE orders SET status=$2 WHERE id=$1")
        .bind(order_id)
        .bind(status)
        .execute(conn)
        .await?;
    Ok(())
}

async fn release_to_needs_refund(conn: &mut PgConnection, order: &OrderRow) -> DomainResult<()> {
    sqlx::query("UPDATE inventory SET status='available', order_id=NULL WHERE order_id=$1 AND status='held'")
        .bind(order.id)
        .execute(&mut *conn)
        .await?;
    sqlx::query(
        "UPDATE purchase_quota SET quantity = quantity - $3 WHERE event_id=$1 AND email=$2",
    )
    .bind(order.event_id)
    .bind(&order.email)
    .bind(order.quantity)
    .execute(&mut *conn)
    .await?;
    set_status(conn, order.id, "needs_refund").await
}

async fn needs_refund(conn: &mut PgConnection, order: &OrderRow, reason: &str) -> DomainResult<()> {
    set_status(conn, order.id, "needs_refund").await?;
    outbox::insert(
        conn,
        "needs_refund",
        &json!({
            "order_id": order.id,
            "email": order.email,
            "amount": order.total,
            "reason": reason
        }),
    )
    .await?;
    Ok(())
}

async fn fulfil(conn: &mut PgConnection, order: &OrderRow) -> DomainResult<()> {
    let inventory_ids = sqlx::query_scalar::<_, i64>(
        "UPDATE inventory SET status='sold' WHERE order_id=$1 AND status='held' RETURNING id",
    )
    .bind(order.id)
    .fetch_all(&mut *conn)
    .await?;

    if inventory_ids.len() != order.quantity as usize {
        return Err(DomainError::internal(format!(
            "fulfil inventory count mismatch: expected {}, got {}",
            order.quantity,
            inventory_ids.len()
        )));
    }

    let mut ticket_ids = Vec::with_capacity(inventory_ids.len());
    for inventory_id in &inventory_ids {
        let ticket_id = Uuid::now_v7();
        sqlx::query(
            "INSERT INTO tickets (id, order_id, inventory_id, status) VALUES ($1,$2,$3,'valid')",
        )
        .bind(ticket_id)
        .bind(order.id)
        .bind(inventory_id)
        .execute(&mut *conn)
        .await?;
        ticket_ids.push(ticket_id);
    }

    sqlx::query("UPDATE orders SET status='paid', paid_at=now() WHERE id=$1")
        .bind(order.id)
        .execute(&mut *conn)
        .await?;

    outbox::insert(
        conn,
        "tickets_issued",
        &json!({
            "order_id": order.id,
            "email": order.email,
            "event_id": order.event_id,
            "ticket_ids": ticket_ids
        }),
    )
    .await?;

    Ok(())
}

async fn reclaim(
    conn: &mut PgConnection,
    order: &OrderRow,
    max_tickets: i32,
) -> DomainResult<bool> {
    if !reserve_quota(
        conn,
        order.event_id,
        &order.email,
        order.quantity,
        max_tickets,
    )
    .await?
    {
        return Ok(false);
    }

    let (kind, price) =
        sqlx::query_as::<_, (String, i64)>("SELECT kind, price FROM zones WHERE id=$1")
            .bind(order.zone_id)
            .fetch_one(&mut *conn)
            .await?;

    let locked: Vec<i64> = if kind == "seated" {
        sqlx::query_scalar::<_, i64>(
            r#"
            SELECT i.id
            FROM inventory i
            JOIN order_items oi ON oi.inventory_id = i.id
            WHERE oi.order_id = $1 AND i.status = 'available'
            ORDER BY i.id
            FOR UPDATE SKIP LOCKED
            "#,
        )
        .bind(order.id)
        .fetch_all(&mut *conn)
        .await?
    } else {
        sqlx::query_scalar::<_, i64>(
            r#"
            SELECT id FROM inventory
            WHERE zone_id = $1 AND status = 'available'
            ORDER BY id
            LIMIT $2
            FOR UPDATE SKIP LOCKED
            "#,
        )
        .bind(order.zone_id)
        .bind(order.quantity as i64)
        .fetch_all(&mut *conn)
        .await?
    };

    if locked.len() != order.quantity as usize {
        return Ok(false);
    }

    sqlx::query("UPDATE inventory SET status='held', order_id=$1 WHERE id = ANY($2)")
        .bind(order.id)
        .bind(&locked)
        .execute(&mut *conn)
        .await?;

    if kind != "seated" {
        sqlx::query("DELETE FROM order_items WHERE order_id=$1")
            .bind(order.id)
            .execute(&mut *conn)
            .await?;
        sqlx::query(
            "INSERT INTO order_items (order_id, inventory_id, price) SELECT $1, unnest($2::bigint[]), $3",
        )
        .bind(order.id)
        .bind(&locked)
        .bind(price)
        .execute(&mut *conn)
        .await?;
    }

    Ok(true)
}

pub async fn apply_webhook(
    conn: &mut PgConnection,
    input: &WebhookInput,
    max_tickets: i32,
) -> DomainResult<WebhookOutcome> {
    let order = get_order_for_update(conn, input.order_id)
        .await?
        .ok_or(DomainError::NotFound)?;

    if find_payment_by_txn(conn, &input.provider_txn_id)
        .await?
        .is_some()
    {
        return Ok(WebhookOutcome::Duplicate);
    }

    if input.status == "failed" {
        insert_payment(
            conn,
            order.id,
            &input.provider_txn_id,
            input.amount,
            "failed",
            &input.raw_payload,
        )
        .await?;
        return Ok(WebhookOutcome::Failed);
    }

    if input.amount != order.total {
        insert_payment(
            conn,
            order.id,
            &input.provider_txn_id,
            input.amount,
            "amount_mismatch",
            &input.raw_payload,
        )
        .await?;
        // Keep paid orders paid: changing them to needs_refund would break I2/I4
        // (sold inventory would belong to a non-paid order) and leave a valid
        // ticket that can still be scanned. The extra payment is recorded and
        // queued for manual refund review instead.
        if order.status == "pending" {
            release_to_needs_refund(conn, &order).await?;
        } else if order.status == "expired" || order.status == "cancelled" {
            set_status(conn, order.id, "needs_refund").await?;
        }
        outbox::insert(
            conn,
            "needs_refund",
            &json!({
                "order_id": order.id,
                "email": order.email,
                "amount": input.amount,
                "reason": if order.status == "paid" { "amount_mismatch_paid" } else { "amount_mismatch" }
            }),
        )
        .await?;
        return Ok(WebhookOutcome::AmountMismatch);
    }

    if order.status == "paid" || order.status == "needs_refund" {
        insert_payment(
            conn,
            order.id,
            &input.provider_txn_id,
            input.amount,
            "duplicate",
            &input.raw_payload,
        )
        .await?;
        outbox::insert(
            conn,
            "needs_refund",
            &json!({
                "order_id": order.id,
                "email": order.email,
                "amount": input.amount,
                "reason": "duplicate_payment"
            }),
        )
        .await?;
        return Ok(WebhookOutcome::Duplicate);
    }

    if order.status == "expired" || order.status == "cancelled" {
        insert_payment(
            conn,
            order.id,
            &input.provider_txn_id,
            input.amount,
            "succeeded",
            &input.raw_payload,
        )
        .await?;

        sqlx::query("SAVEPOINT reclaim").execute(&mut *conn).await?;
        let reclaimed = reclaim(conn, &order, max_tickets).await?;
        if reclaimed {
            sqlx::query("RELEASE SAVEPOINT reclaim")
                .execute(&mut *conn)
                .await?;
            fulfil(conn, &order).await?;
            return Ok(WebhookOutcome::Reclaimed);
        }
        sqlx::query("ROLLBACK TO SAVEPOINT reclaim")
            .execute(&mut *conn)
            .await?;
        needs_refund(conn, &order, "reclaim_unavailable").await?;
        return Ok(WebhookOutcome::NeedsRefund);
    }

    if order.status == "pending" {
        insert_payment(
            conn,
            order.id,
            &input.provider_txn_id,
            input.amount,
            "succeeded",
            &input.raw_payload,
        )
        .await?;
        fulfil(conn, &order).await?;
        return Ok(WebhookOutcome::Processed);
    }

    Err(DomainError::internal(format!(
        "unexpected order status {}",
        order.status
    )))
}
