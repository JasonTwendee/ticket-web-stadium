use axum::http::HeaderMap;
use chrono::{DateTime, Utc};
use domain::error::{DomainError, DomainResult};
use domain::repo::redis::rate_limit;
use sqlx::PgPool;

use crate::state::AppState;

pub async fn enforce_rate_limit(
    state: &AppState,
    scope: &str,
    key: &str,
    limit: i64,
    window_seconds: u64,
) -> DomainResult<()> {
    if state.config.loadtest_mode {
        return Ok(());
    }
    let mut conn = state.redis.clone();
    if let Some(retry_after) =
        rate_limit::check(&mut conn, scope, key, limit, window_seconds).await?
    {
        return Err(DomainError::RateLimited { retry_after });
    }
    Ok(())
}

pub fn client_ip(headers: &HeaderMap) -> String {
    headers
        .get("x-real-ip")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .unwrap_or("local")
        .to_string()
}

pub async fn db_now(pool: &PgPool) -> DomainResult<DateTime<Utc>> {
    let now = sqlx::query_scalar::<_, DateTime<Utc>>("SELECT now()")
        .fetch_one(pool)
        .await?;
    Ok(now)
}

pub async fn invalidate_zone(state: &AppState, zone_id: i64) {
    let mut redis = state.redis.clone();
    if let Err(err) = domain::repo::redis::cache::invalidate_zone(&mut redis, zone_id).await {
        tracing::warn!(error = %err, zone_id, "failed to invalidate seat cache");
    }
}
