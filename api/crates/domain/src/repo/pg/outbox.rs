use serde_json::Value;
use sqlx::PgConnection;

use crate::error::DomainResult;
use crate::model::OutboxRow;

pub async fn insert(conn: &mut PgConnection, kind: &str, payload: &Value) -> DomainResult<i64> {
    let id = sqlx::query_scalar::<_, i64>(
        "INSERT INTO outbox (kind, payload) VALUES ($1,$2) RETURNING id",
    )
    .bind(kind)
    .bind(payload)
    .fetch_one(conn)
    .await?;
    Ok(id)
}

pub async fn claim_batch(conn: &mut PgConnection, limit: i64) -> DomainResult<Vec<OutboxRow>> {
    let rows = sqlx::query_as::<_, OutboxRow>(
        r#"
        UPDATE outbox
        SET next_attempt_at = now() + interval '2 minutes',
            attempts = attempts + 1
        WHERE id IN (
            SELECT id FROM outbox
            WHERE sent_at IS NULL
              AND attempts < 10
              AND next_attempt_at <= now()
            ORDER BY id
            FOR UPDATE SKIP LOCKED
            LIMIT $1
        )
        RETURNING id, kind, payload, attempts, next_attempt_at, sent_at, last_error
        "#,
    )
    .bind(limit)
    .fetch_all(conn)
    .await?;
    Ok(rows)
}

pub async fn mark_sent(conn: &mut PgConnection, id: i64) -> DomainResult<()> {
    sqlx::query("UPDATE outbox SET sent_at = now(), last_error = NULL WHERE id = $1")
        .bind(id)
        .execute(conn)
        .await?;
    Ok(())
}

pub async fn mark_failed(
    conn: &mut PgConnection,
    id: i64,
    error: &str,
    attempts: i32,
) -> DomainResult<()> {
    let backoff = 2_i64.saturating_pow(attempts.clamp(0, 10) as u32).min(3600);
    sqlx::query(
        "UPDATE outbox SET last_error = $2, next_attempt_at = now() + make_interval(secs => $3) WHERE id = $1",
    )
    .bind(id)
    .bind(error)
    .bind(backoff)
    .execute(conn)
    .await?;
    Ok(())
}

pub async fn count_pending(conn: &mut PgConnection) -> DomainResult<i64> {
    let count = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM outbox WHERE sent_at IS NULL AND attempts < 10",
    )
    .fetch_one(conn)
    .await?;
    Ok(count)
}
