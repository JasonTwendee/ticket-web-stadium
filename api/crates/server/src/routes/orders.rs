use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use uuid::Uuid;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::{CreateOrder, OrderResponse};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::model::OrderRow;
use domain::repo::pg::events;
use domain::repo::pg::orders::{self, HoldInput, HoldOutcome};
use domain::rules::{normalize_email, request_hash, validate_phone};

async fn response_for(state: &AppState, order: &OrderRow) -> Result<OrderResponse, AppError> {
    let mut conn = state.db.acquire().await?;
    let items = orders::get_items(&mut conn, order.id).await?;
    let server_time = util::db_now(&state.db).await?;
    Ok(OrderResponse::from_parts(order, items, server_time))
}

pub async fn create(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<CreateOrder>,
) -> Result<(StatusCode, Json<OrderResponse>), AppError> {
    let admission = jwt::require_admission(&headers, &state.config)?;
    let buyer = jwt::require_buyer(&headers, &state.config)?;
    let event_id = admission.eid.unwrap_or(state.config.event_id);
    if buyer.eid != Some(event_id) {
        return Err(DomainError::Unauthorized("event mismatch".into()).into());
    }
    if buyer.sid != admission.sid {
        return Err(DomainError::Unauthorized("admission/buyer sid mismatch".into()).into());
    }
    let email = buyer
        .sub
        .as_deref()
        .map(normalize_email)
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing email".into())))?;

    util::enforce_rate_limit(&state, "orders", &email, 10, 60).await?;

    let idempotency_key = headers
        .get("idempotency-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or_else(|| AppError::from(DomainError::validation("missing Idempotency-Key")))?
        .to_string();

    if !validate_phone(&body.phone) {
        return Err(DomainError::validation("invalid phone").into());
    }

    let (seat_ids, quantity) = match (&body.seat_ids, body.quantity) {
        (Some(ids), None) => {
            if ids.is_empty() || ids.len() > 4 {
                return Err(DomainError::validation("seat_ids must be 1..=4").into());
            }
            let mut unique = ids.clone();
            unique.sort_unstable();
            unique.dedup();
            if unique.len() != ids.len() {
                return Err(DomainError::validation("duplicate seat_ids").into());
            }
            (Some(unique), None)
        }
        (None, Some(q)) => {
            if !(1..=4).contains(&q) {
                return Err(DomainError::validation("quantity must be 1..=4").into());
            }
            (None, Some(q))
        }
        _ => return Err(DomainError::validation("exactly one of seat_ids or quantity").into()),
    };

    let mut conn = state.db.acquire().await?;
    let zone = events::get_zone(&mut conn, body.zone_id).await?;
    if zone.event_id != event_id {
        return Err(DomainError::NotFound.into());
    }
    match zone.kind.as_str() {
        "seated" if seat_ids.is_none() => {
            return Err(DomainError::validation("seated zone requires seat_ids").into())
        }
        "standing" if quantity.is_none() => {
            return Err(DomainError::validation("standing zone requires quantity").into())
        }
        _ => {}
    }

    let event = events::get_event(&mut conn, event_id).await?;
    let now = util::db_now(&state.db).await?;
    if now < event.sale_opens_at {
        return Err(DomainError::SaleNotOpen.into());
    }
    drop(conn);

    let hash = request_hash(body.zone_id, &body.phone, seat_ids.as_deref(), quantity);

    let input = HoldInput {
        event_id,
        zone: &zone,
        email: &email,
        phone: &body.phone,
        idempotency_key: &idempotency_key,
        request_hash: &hash,
        seat_ids: seat_ids.clone(),
        quantity,
        max_tickets: state.config.max_tickets_per_email,
        hold_ttl_seconds: state.config.hold_ttl_seconds,
    };

    let mut tx = state.db.begin().await?;
    match orders::create_hold(&mut tx, &input).await {
        Ok(HoldOutcome::Created(order)) => {
            tx.commit().await?;
            state.metrics.inc_orders();
            util::invalidate_zone(&state, zone.id).await;
            let response = response_for(&state, &order).await?;
            Ok((StatusCode::CREATED, Json(response)))
        }
        Ok(HoldOutcome::Replay(order)) => {
            tx.rollback().await.ok();
            let response = response_for(&state, &order).await?;
            Ok((StatusCode::OK, Json(response)))
        }
        Err(DomainError::IdempotencyRace) => {
            tx.rollback().await.ok();
            let mut conn = state.db.acquire().await?;
            if let Some(order) =
                orders::find_by_key(&mut conn, event_id, &email, &idempotency_key).await?
            {
                if order.request_hash != hash {
                    return Err(DomainError::IdempotencyMismatch.into());
                }
                let response = response_for(&state, &order).await?;
                Ok((StatusCode::OK, Json(response)))
            } else {
                Err(DomainError::ServiceUnavailable("idempotency race".into()).into())
            }
        }
        Err(DomainError::QuotaExceeded) => {
            tx.rollback().await.ok();
            let mut conn = state.db.acquire().await?;
            if let Some(order) =
                orders::find_by_key(&mut conn, event_id, &email, &idempotency_key).await?
            {
                if order.request_hash == hash {
                    let response = response_for(&state, &order).await?;
                    return Ok((StatusCode::OK, Json(response)));
                }
                return Err(DomainError::IdempotencyMismatch.into());
            }
            Err(DomainError::QuotaExceeded.into())
        }
        Err(err) => {
            tx.rollback().await.ok();
            Err(err.into())
        }
    }
}

pub async fn get(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(order_id): Path<Uuid>,
) -> Result<Json<OrderResponse>, AppError> {
    let buyer = jwt::require_buyer(&headers, &state.config)?;
    let email = buyer
        .sub
        .as_deref()
        .map(normalize_email)
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing email".into())))?;
    let mut conn = state.db.acquire().await?;
    let order = orders::get_order_for_buyer(&mut conn, order_id, &email)
        .await?
        .ok_or(DomainError::NotFound)?;
    let response = response_for(&state, &order).await?;
    Ok(Json(response))
}

pub async fn cancel(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(order_id): Path<Uuid>,
) -> Result<Json<OrderResponse>, AppError> {
    let buyer = jwt::require_buyer(&headers, &state.config)?;
    let email = buyer
        .sub
        .as_deref()
        .map(normalize_email)
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing email".into())))?;

    let mut tx = state.db.begin().await?;
    let exists = orders::get_order_for_buyer(&mut tx, order_id, &email).await?;
    if exists.is_none() {
        tx.rollback().await.ok();
        return Err(DomainError::NotFound.into());
    }
    let order = orders::release_order(&mut tx, order_id, "cancelled").await?;
    tx.commit().await?;
    util::invalidate_zone(&state, order.zone_id).await;
    let response = response_for(&state, &order).await?;
    Ok(Json(response))
}
