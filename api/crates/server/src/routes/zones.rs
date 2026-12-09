use axum::extract::{Path, State};
use axum::http::HeaderMap;
use axum::Json;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::SeatMapResponse;
use crate::state::AppState;
use domain::repo::pg::events;
use domain::repo::redis::cache;

pub async fn seats(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(zone_id): Path<i64>,
) -> Result<Json<SeatMapResponse>, AppError> {
    let claims = jwt::require_admission(&headers, &state.config)?;

    let mut conn = state.db.acquire().await?;
    let zone = events::get_zone(&mut conn, zone_id).await?;
    if claims.eid != Some(zone.event_id) {
        return Err(crate::error::AppError::from(
            domain::error::DomainError::NotFound,
        ));
    }

    let mut redis = state.redis.clone();
    if let Ok(Some(cached)) = cache::get(&mut redis, zone_id).await {
        if let Ok(seats) = serde_json::from_str::<Vec<(i64, String, i32, i32)>>(&cached) {
            return Ok(Json(SeatMapResponse { zone_id, seats }));
        }
    }

    let rows = events::list_seats(&mut conn, zone_id).await?;
    let seats: Vec<(i64, String, i32, i32)> = rows
        .into_iter()
        .map(|row| (row.id, row.row_label, row.seat_number, row.available))
        .collect();

    if let Ok(encoded) = serde_json::to_string(&seats) {
        let _ = cache::set(
            &mut redis,
            zone_id,
            &encoded,
            state.config.seat_cache_seconds,
        )
        .await;
    }

    Ok(Json(SeatMapResponse { zone_id, seats }))
}
