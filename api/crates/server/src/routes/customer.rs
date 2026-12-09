use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use chrono::{Duration, Utc};
use serde_json::json;
use uuid::Uuid;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::{
    CustomerOrderResponse, CustomerOtpRequest, CustomerTicketResponse, CustomerVerifyRequest,
};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::pg::events;
use domain::repo::pg::orders;
use domain::repo::pg::tickets;
use domain::repo::redis::otp;
use domain::repo::redis::otp::VerifyResult;
use domain::rules::{generate_otp, hash_otp, normalize_email};

const CUSTOMER_OTP_EVENT: Uuid = Uuid::nil();

pub async fn otp(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<CustomerOtpRequest>,
) -> Result<StatusCode, AppError> {
    let email = normalize_email(&body.email);
    if !email.contains('@') {
        return Err(DomainError::validation("invalid email").into());
    }
    let ip = util::client_ip(&headers);

    util::enforce_rate_limit(
        &state,
        "customer-otp-email",
        &email,
        1,
        state.config.otp_resend_seconds,
    )
    .await?;
    util::enforce_rate_limit(&state, "customer-otp-email-hour", &email, 10, 3600).await?;
    util::enforce_rate_limit(&state, "customer-otp-ip", &ip, 30, 3600).await?;

    let code = if state.config.loadtest_mode {
        "000000".to_string()
    } else {
        generate_otp()
    };
    let hash = hash_otp(&state.config.otp_secret, CUSTOMER_OTP_EVENT, &email, &code)?;
    let mut redis = state.redis.clone();
    otp::store(
        &mut redis,
        CUSTOMER_OTP_EVENT,
        &email,
        &hash,
        state.config.otp_ttl_seconds,
    )
    .await?;

    if !state.config.loadtest_mode {
        let mailer = state.mailer.clone();
        let to = email.clone();
        tokio::spawn(async move {
            if let Err(err) = mailer.send_otp(&to, &code).await {
                tracing::error!(error = %err, "send customer OTP email failed");
            }
        });
    }

    Ok(StatusCode::ACCEPTED)
}

pub async fn verify(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<CustomerVerifyRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    let email = normalize_email(&body.email);
    let ip = util::client_ip(&headers);
    util::enforce_rate_limit(&state, "customer-verify-email", &email, 10, 60).await?;
    util::enforce_rate_limit(&state, "customer-verify-ip", &ip, 30, 60).await?;

    let candidate = hash_otp(
        &state.config.otp_secret,
        CUSTOMER_OTP_EVENT,
        &email,
        &body.code,
    )?;
    let mut redis = state.redis.clone();
    let result = otp::verify(
        &mut redis,
        CUSTOMER_OTP_EVENT,
        &email,
        &candidate,
        state.config.otp_ttl_seconds,
    )
    .await?;
    let valid = match result {
        VerifyResult::Ok => true,
        VerifyResult::Invalid { .. } => false,
        VerifyResult::Missing => state.config.loadtest_mode && body.code == "000000",
    };
    if !valid {
        return Err(DomainError::OtpInvalid.into());
    }

    let token = jwt::issue_customer(&state.config, &email)?;
    let expires_at = Utc::now() + Duration::hours(24);
    Ok(Json(json!({ "token": token, "expires_at": expires_at })))
}

pub async fn orders(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<CustomerOrderResponse>>, AppError> {
    let claims = jwt::require_customer(&headers, &state.config)?;
    let email = claims
        .sub
        .as_deref()
        .map(normalize_email)
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing email".into())))?;

    let mut conn = state.db.acquire().await?;
    let rows = orders::list_for_email(&mut conn, &email).await?;
    let now = util::db_now(&state.db).await?;

    let mut response = Vec::with_capacity(rows.len());
    for row in rows {
        let event = events::get_event(&mut conn, row.event_id).await?;
        let reveal = state.config.email_qr_early || now >= event.qr_reveal_at;
        let ticket_rows = tickets::list_tickets(&mut conn, row.id).await?;
        let tickets = ticket_rows
            .into_iter()
            .map(|ticket| CustomerTicketResponse {
                id: ticket.id,
                zone_name: ticket.zone_name,
                row_label: ticket.row_label,
                seat_number: ticket.seat_number,
                status: ticket.status,
                qr: if reveal {
                    Some(state.qr.sign(ticket.id, event.id))
                } else {
                    None
                },
            })
            .collect();

        response.push(CustomerOrderResponse {
            id: row.id,
            status: row.status,
            total: row.total,
            quantity: row.quantity,
            created_at: row.created_at,
            event_id: row.event_id,
            event_name: row.event_name,
            event_starts_at: row.event_starts_at,
            event_poster_url: row.event_poster_url,
            event_venue: row.event_venue,
            tickets,
        });
    }

    Ok(Json(response))
}
