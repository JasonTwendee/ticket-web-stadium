use axum::extract::{Path, Query, State};
use axum::Json;
use serde::Deserialize;
use uuid::Uuid;

use crate::error::AppError;
use crate::routes::models::{EventListResponse, EventResponse, EventSummaryResponse};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::pg::events;

#[derive(Debug, Deserialize)]
pub struct EventListQuery {
    tenant: Option<String>,
}

pub async fn list(
    State(state): State<AppState>,
    Query(query): Query<EventListQuery>,
) -> Result<Json<EventListResponse>, AppError> {
    let mut conn = state.db.acquire().await?;
    let tenant_slug = query
        .tenant
        .as_deref()
        .unwrap_or(events::DEFAULT_TENANT_SLUG);
    let tenant_id = events::tenant_id_by_slug(&mut conn, tenant_slug)
        .await?
        .ok_or(DomainError::NotFound)?;
    let rows = events::list_published_events(&mut conn, tenant_id).await?;
    let server_time = util::db_now(&state.db).await?;

    Ok(Json(EventListResponse {
        server_time,
        events: rows.into_iter().map(EventSummaryResponse::from).collect(),
    }))
}

pub async fn get_event(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> Result<Json<EventResponse>, AppError> {
    let mut conn = state.db.acquire().await?;
    let event = events::get_event(&mut conn, id).await?;
    let zones = events::list_zones(&mut conn, id).await?;
    let server_time = util::db_now(&state.db).await?;

    Ok(Json(EventResponse::from_parts(&event, zones, server_time)))
}
