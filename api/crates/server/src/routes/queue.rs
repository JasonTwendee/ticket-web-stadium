use axum::extract::{Query, State};
use axum::http::HeaderMap;
use axum::Json;
use chrono::{TimeZone, Utc};
use serde_json::json;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::{QueueJoin, QueueStatusQuery};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::pg::events;
use domain::repo::redis::queue::{self, QueueState};

pub async fn join(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<QueueJoin>,
) -> Result<Json<serde_json::Value>, AppError> {
    let ip = util::client_ip(&headers);
    util::enforce_rate_limit(&state, "queue-join", &ip, 10, 60).await?;

    let mut conn = state.db.acquire().await?;
    let event = events::get_event(&mut conn, body.event_id).await?;
    if event.status != "published" {
        return Err(DomainError::NotFound.into());
    }
    if event.sale_opens_at > chrono::Utc::now() {
        return Err(DomainError::SaleNotOpen.into());
    }
    drop(conn);

    let mut redis = state.redis.clone();
    let sid = queue::join(&mut redis, body.event_id, body.sid).await?;
    Ok(Json(json!({ "sid": sid })))
}

pub async fn status(
    State(state): State<AppState>,
    Query(query): Query<QueueStatusQuery>,
) -> Result<Json<serde_json::Value>, AppError> {
    util::enforce_rate_limit(&state, "queue-status", &query.sid.to_string(), 30, 60).await?;

    let mut redis = state.redis.clone();
    match queue::status(&mut redis, query.event_id, query.sid).await? {
        QueueState::Admitted { expires_at } => {
            let token = jwt::issue_admission(
                &state.config,
                query.sid,
                query.event_id,
                Some(expires_at as usize),
            )?;
            let expires = Utc
                .timestamp_opt(expires_at, 0)
                .single()
                .ok_or_else(|| AppError::internal("invalid admission expiry"))?;
            Ok(Json(json!({
                "state": "admitted",
                "admission_token": token,
                "admission_expires_at": expires
            })))
        }
        QueueState::Waiting { position } => Ok(Json(json!({
            "state": "waiting",
            "position": position,
            "poll_after_ms": 5000
        }))),
        QueueState::NotFound => Err(DomainError::NotFound.into()),
    }
}
