use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use uuid::Uuid;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::TicketResponse;
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::pg::events;
use domain::repo::pg::orders;
use domain::repo::pg::outbox;
use domain::repo::pg::tickets;
use domain::rules::normalize_email;
use serde_json::json;

pub async fn list(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(order_id): Path<Uuid>,
) -> Result<Json<Vec<TicketResponse>>, AppError> {
    let claims = jwt::require_view_or_buyer(&headers, &state.config)?;
    let mut conn = state.db.acquire().await?;

    if claims.typ == "view" {
        if claims.oid != Some(order_id) {
            return Err(DomainError::NotFound.into());
        }
    } else {
        let email = claims
            .sub
            .as_deref()
            .map(normalize_email)
            .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing email".into())))?;
        if orders::get_order_for_buyer(&mut conn, order_id, &email)
            .await?
            .is_none()
        {
            return Err(DomainError::NotFound.into());
        }
    }

    let order = orders::get_order(&mut conn, order_id)
        .await?
        .ok_or(DomainError::NotFound)?;
    let event = events::get_event(&mut conn, order.event_id).await?;
    let now = util::db_now(&state.db).await?;
    let reveal = state.config.email_qr_early || now >= event.qr_reveal_at;

    let tickets = tickets::list_tickets(&mut conn, order_id).await?;
    let response = tickets
        .into_iter()
        .map(|ticket| {
            let qr = if reveal {
                Some(state.qr.sign(ticket.id, event.id))
            } else {
                None
            };
            TicketResponse::from_ticket(ticket, qr, event.qr_reveal_at)
        })
        .collect();

    Ok(Json(response))
}

pub async fn resend(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(order_id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    let claims = jwt::require_view_or_buyer(&headers, &state.config)
        .or_else(|_| jwt::require_customer(&headers, &state.config))?;
    util::enforce_rate_limit(&state, "ticket-resend", &order_id.to_string(), 3, 3600).await?;
    let mut conn = state.db.acquire().await?;
    let order = orders::get_order(&mut conn, order_id)
        .await?
        .ok_or(DomainError::NotFound)?;

    let allowed = match claims.typ.as_str() {
        "view" => claims.oid == Some(order_id),
        "buyer" | "cust" => claims
            .sub
            .as_deref()
            .map(normalize_email)
            .is_some_and(|email| email == order.email),
        _ => false,
    };
    if !allowed {
        return Err(DomainError::NotFound.into());
    }
    if order.status != "paid" {
        return Err(DomainError::OrderNotPending.into());
    }

    let ticket_rows = tickets::list_tickets(&mut conn, order_id).await?;
    let ticket_ids: Vec<Uuid> = ticket_rows.into_iter().map(|ticket| ticket.id).collect();
    outbox::insert(
        &mut conn,
        "tickets_issued",
        &json!({
            "order_id": order.id,
            "email": order.email,
            "event_id": order.event_id,
            "ticket_ids": ticket_ids
        }),
    )
    .await?;

    Ok(StatusCode::ACCEPTED)
}
