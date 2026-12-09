use axum::extract::State;
use axum::Json;
use chrono::{TimeZone, Utc};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

use crate::auth::jwt;
use crate::state::AppState;
use domain::error::DomainError;

#[derive(Debug, Deserialize)]
pub struct DevAdmission {
    pub event_id: Uuid,
    pub sid: Option<Uuid>,
}

pub async fn admission(
    State(state): State<AppState>,
    Json(body): Json<DevAdmission>,
) -> Result<Json<serde_json::Value>, crate::error::AppError> {
    if !state.config.is_dev() || !state.config.dev_routes_enabled {
        return Err(DomainError::NotFound.into());
    }
    let sid = body.sid.unwrap_or_else(Uuid::now_v7);
    let exp = Utc::now().timestamp() + state.config.admission_token_ttl_seconds;
    let token = jwt::issue_admission(&state.config, sid, body.event_id, Some(exp as usize))?;
    Ok(Json(json!({
        "sid": sid,
        "admission_token": token,
        "admission_expires_at": Utc.timestamp_opt(exp, 0).single()
    })))
}
