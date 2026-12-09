use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::{DomainError, DomainResult};
use crate::model::{OrderItemRow, OrderRow, ZoneRow};

pub struct HoldInput<'a> {
    pub event_id: Uuid,
    pub zone: &'a ZoneRow,
    pub email: &'a str,
    pub phone: &'a str,
    pub idempotency_key: &'a str,
    pub request_hash: &'a str,
    pub seat_ids: Option<Vec<i64>>,
    pub quantity: Option<i32>,
    pub max_tickets: i32,
    pub hold_ttl_seconds: i64,
}

pub enum HoldOutcome {
    Created(OrderRow),
    Replay(OrderRow),
}

fn is_unique_violation(err: &sqlx::Error) -> bool {
    matches!(err, sqlx::Error::Database(db) if db.code().as_deref() == Some("23505"))
}

pub async fn find_by_key(
    conn: &mut PgConnection,
    event_id: Uuid,
    email: &str,
    key: &str,
) -> DomainResult<Option<OrderRow>> {
    let row = sqlx::query_as::<_, OrderRow>(
        r#"
        SELECT id, event_id, zone_id, email, phone, status, quantity, total,
               idempotency_key, request_hash, expires_at, created_at, paid_at
        FROM orders WHERE event_id=$1 AND email=$2 AND idempotency_key=$3
        "#,
    )
    .bind(event_id)
    .bind(email)
    .bind(key)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn list_for_email(
    conn: &mut PgConnection,
    email: &str,
) -> DomainResult<Vec<crate::model::CustomerOrderRow>> {
    let rows = sqlx::query_as::<_, crate::model::CustomerOrderRow>(
        r#"
        SELECT o.id, o.status, o.total, o.quantity, o.created_at, o.paid_at,
               e.id AS event_id, e.name AS event_name, e.starts_at AS event_starts_at,
               e.poster_url AS event_poster_url, e.venue AS event_venue
        FROM orders o
        JOIN events e ON e.id = o.event_id
        WHERE o.email = $1 AND o.status IN ('paid', 'pending', 'needs_refund')
        ORDER BY o.created_at DESC
        "#,
    )
    .bind(email)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn get_order(conn: &mut PgConnection, order_id: Uuid) -> DomainResult<Option<OrderRow>> {
    let row = sqlx::query_as::<_, OrderRow>(
        r#"
        SELECT id, event_id, zone_id, email, phone, status, quantity, total,
               idempotency_key, request_hash, expires_at, created_at, paid_at
        FROM orders WHERE id=$1
        "#,
    )
    .bind(order_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn get_order_for_buyer(
    conn: &mut PgConnection,
    order_id: Uuid,
    email: &str,
) -> DomainResult<Option<OrderRow>> {
    let row = sqlx::query_as::<_, OrderRow>(
        r#"
        SELECT id, event_id, zone_id, email, phone, status, quantity, total,
               idempotency_key, request_hash, expires_at, created_at, paid_at
        FROM orders WHERE id=$1 AND email=$2
        "#,
    )
    .bind(order_id)
    .bind(email)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn get_order_for_update(
    conn: &mut PgConnection,
    order_id: Uuid,
) -> DomainResult<Option<OrderRow>> {
    let row = sqlx::query_as::<_, OrderRow>(
        r#"
        SELECT id, event_id, zone_id, email, phone, status, quantity, total,
               idempotency_key, request_hash, expires_at, created_at, paid_at
        FROM orders WHERE id=$1 FOR UPDATE
        "#,
    )
    .bind(order_id)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn get_items(conn: &mut PgConnection, order_id: Uuid) -> DomainResult<Vec<OrderItemRow>> {
    let rows = sqlx::query_as::<_, OrderItemRow>(
        r#"
        SELECT oi.inventory_id, i.row_label, i.seat_number, oi.price
        FROM order_items oi
        JOIN inventory i ON i.id = oi.inventory_id
        WHERE oi.order_id = $1
        ORDER BY i.row_label, i.seat_number
        "#,
    )
    .bind(order_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub(crate) async fn reserve_quota(
    conn: &mut PgConnection,
    event_id: Uuid,
    email: &str,
    quantity: i32,
    max_tickets: i32,
) -> DomainResult<bool> {
    let row = sqlx::query_scalar::<_, i32>(
        r#"
        INSERT INTO purchase_quota (event_id, email, quantity)
        VALUES ($1,$2,$3)
        ON CONFLICT (event_id, email) DO UPDATE
          SET quantity = purchase_quota.quantity + EXCLUDED.quantity
          WHERE purchase_quota.quantity + EXCLUDED.quantity <= $4
        RETURNING quantity
        "#,
    )
    .bind(event_id)
    .bind(email)
    .bind(quantity)
    .bind(max_tickets)
    .fetch_optional(conn)
    .await?;
    Ok(row.is_some())
}

pub async fn lock_seated(
    conn: &mut PgConnection,
    zone_id: i64,
    seat_ids: &[i64],
) -> DomainResult<Vec<i64>> {
    let rows = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT id FROM inventory
        WHERE id = ANY($1) AND zone_id = $2 AND status = 'available'
        ORDER BY id
        FOR UPDATE SKIP LOCKED
        "#,
    )
    .bind(seat_ids)
    .bind(zone_id)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn lock_standing(
    conn: &mut PgConnection,
    zone_id: i64,
    quantity: i32,
) -> DomainResult<Vec<i64>> {
    let rows = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT id FROM inventory
        WHERE zone_id = $1 AND status = 'available'
        ORDER BY id
        LIMIT $2
        FOR UPDATE SKIP LOCKED
        "#,
    )
    .bind(zone_id)
    .bind(quantity as i64)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

async fn insert_order(
    conn: &mut PgConnection,
    input: &HoldInput<'_>,
    quantity: i32,
) -> DomainResult<OrderRow> {
    let order_id = Uuid::now_v7();
    let total = input
        .zone
        .price
        .checked_mul(quantity as i64)
        .ok_or_else(|| DomainError::internal("order total overflow"))?;
    let row = sqlx::query_as::<_, OrderRow>(
        r#"
        INSERT INTO orders
          (id, event_id, zone_id, email, phone, status, quantity, total,
           idempotency_key, request_hash, expires_at)
        VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8,$9,
                now() + make_interval(secs => $10))
        RETURNING id, event_id, zone_id, email, phone, status, quantity, total,
                  idempotency_key, request_hash, expires_at, created_at, paid_at
        "#,
    )
    .bind(order_id)
    .bind(input.event_id)
    .bind(input.zone.id)
    .bind(input.email)
    .bind(input.phone)
    .bind(quantity)
    .bind(total)
    .bind(input.idempotency_key)
    .bind(input.request_hash)
    .bind(input.hold_ttl_seconds)
    .fetch_one(conn)
    .await?;
    Ok(row)
}

async fn update_inventory_held(
    conn: &mut PgConnection,
    order_id: Uuid,
    inventory_ids: &[i64],
) -> DomainResult<u64> {
    let result = sqlx::query(
        "UPDATE inventory SET status='held', order_id=$1 WHERE id = ANY($2) AND status='available'",
    )
    .bind(order_id)
    .bind(inventory_ids)
    .execute(conn)
    .await?;
    Ok(result.rows_affected())
}

async fn insert_order_items(
    conn: &mut PgConnection,
    order_id: Uuid,
    inventory_ids: &[i64],
    price: i64,
) -> DomainResult<()> {
    sqlx::query(
        "INSERT INTO order_items (order_id, inventory_id, price) SELECT $1, unnest($2::bigint[]), $3",
    )
    .bind(order_id)
    .bind(inventory_ids)
    .bind(price)
    .execute(conn)
    .await?;
    Ok(())
}

pub async fn create_hold(
    conn: &mut PgConnection,
    input: &HoldInput<'_>,
) -> DomainResult<HoldOutcome> {
    if let Some(existing) =
        find_by_key(conn, input.event_id, input.email, input.idempotency_key).await?
    {
        if existing.request_hash == input.request_hash {
            return Ok(HoldOutcome::Replay(existing));
        }
        return Err(DomainError::IdempotencyMismatch);
    }

    let quantity = match (&input.seat_ids, input.quantity) {
        (Some(ids), None) => ids.len() as i32,
        (None, Some(q)) => q,
        _ => {
            return Err(DomainError::validation(
                "exactly one of seat_ids or quantity",
            ))
        }
    };
    if !(1..=4).contains(&quantity) || quantity > input.max_tickets {
        return Err(DomainError::validation("quantity must be 1..=4"));
    }

    if !reserve_quota(
        conn,
        input.event_id,
        input.email,
        quantity,
        input.max_tickets,
    )
    .await?
    {
        if let Some(existing) =
            find_by_key(conn, input.event_id, input.email, input.idempotency_key).await?
        {
            if existing.request_hash == input.request_hash {
                return Ok(HoldOutcome::Replay(existing));
            }
            return Err(DomainError::IdempotencyMismatch);
        }
        return Err(DomainError::QuotaExceeded);
    }

    let locked = if let Some(ids) = &input.seat_ids {
        let locked = lock_seated(conn, input.zone.id, ids).await?;
        if locked.len() < ids.len() {
            let missing = ids
                .iter()
                .copied()
                .filter(|id| !locked.contains(id))
                .collect::<Vec<_>>();
            return Err(DomainError::SeatUnavailable(missing));
        }
        locked
    } else {
        let locked = lock_standing(conn, input.zone.id, quantity).await?;
        if locked.len() < quantity as usize {
            return Err(DomainError::SoldOut);
        }
        locked
    };

    let order = match insert_order(conn, input, quantity).await {
        Ok(order) => order,
        Err(DomainError::Db(err)) if is_unique_violation(&err) => {
            return Err(DomainError::IdempotencyRace);
        }
        Err(err) => return Err(err),
    };

    let updated = update_inventory_held(conn, order.id, &locked).await?;
    if updated < quantity as u64 {
        return Err(DomainError::internal("inventory update count mismatch"));
    }
    insert_order_items(conn, order.id, &locked, input.zone.price).await?;

    Ok(HoldOutcome::Created(order))
}

pub async fn release_order(
    conn: &mut PgConnection,
    order_id: Uuid,
    new_status: &str,
) -> DomainResult<OrderRow> {
    let order = get_order_for_update(conn, order_id)
        .await?
        .ok_or(DomainError::NotFound)?;
    if order.status != "pending" {
        return Err(DomainError::OrderNotPending);
    }

    sqlx::query("UPDATE inventory SET status='available', order_id=NULL WHERE order_id=$1 AND status='held'")
        .bind(order_id)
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

    let updated = sqlx::query_as::<_, OrderRow>(
        r#"
        UPDATE orders SET status=$2 WHERE id=$1
        RETURNING id, event_id, zone_id, email, phone, status, quantity, total,
                  idempotency_key, request_hash, expires_at, created_at, paid_at
        "#,
    )
    .bind(order_id)
    .bind(new_status)
    .fetch_one(conn)
    .await?;
    Ok(updated)
}

pub async fn expired_order_ids(conn: &mut PgConnection, limit: i64) -> DomainResult<Vec<Uuid>> {
    let ids = sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT id FROM orders
        WHERE status='pending' AND expires_at < now()
        ORDER BY expires_at
        LIMIT $1
        FOR UPDATE SKIP LOCKED
        "#,
    )
    .bind(limit)
    .fetch_all(conn)
    .await?;
    Ok(ids)
}
