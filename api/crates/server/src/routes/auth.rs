use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use chrono::Utc;
use serde_json::json;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::{OtpRequest, VerifyRequest};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::redis::otp;
use domain::repo::redis::otp::VerifyResult;
use domain::rules::{generate_otp, hash_otp, normalize_email};

pub async fn otp(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<OtpRequest>,
) -> Result<StatusCode, AppError> {
    let claims = jwt::require_admission(&headers, &state.config)?;
    let email = normalize_email(&body.email);
    if !email.contains('@') {
        return Err(DomainError::validation("invalid email").into());
    }
    let event_id = claims.eid.unwrap_or(state.config.event_id);
    let ip = util::client_ip(&headers);

    util::enforce_rate_limit(
        &state,
        "otp-email",
        &email,
        1,
        state.config.otp_resend_seconds,
    )
    .await?;
    util::enforce_rate_limit(&state, "otp-email-hour", &email, 5, 3600).await?;
    util::enforce_rate_limit(&state, "otp-ip", &ip, 20, 3600).await?;

    let code = if state.config.loadtest_mode {
        "000000".to_string()
    } else {
        generate_otp()
    };
    let hash = hash_otp(&state.config.otp_secret, event_id, &email, &code)?;

    let mut redis = state.redis.clone();
    otp::store(
        &mut redis,
        event_id,
        &email,
        &hash,
        state.config.otp_ttl_seconds,
    )
    .await?;

    if !state.config.loadtest_mode {
        let mailer = state.mailer.clone();
        let to = email.clone();
        let code = code.clone();
        tokio::spawn(async move {
            if let Err(err) = mailer.send_otp(&to, &code).await {
                tracing::error!(error = %err, "send otp email failed");
            }
        });
    }

    Ok(StatusCode::ACCEPTED)
}

pub async fn verify(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<VerifyRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    let claims = jwt::require_admission(&headers, &state.config)?;
    let email = normalize_email(&body.email);
    let event_id = claims.eid.unwrap_or(state.config.event_id);

    let ip = util::client_ip(&headers);
    util::enforce_rate_limit(&state, "otp-verify-email", &email, 10, 60).await?;
    util::enforce_rate_limit(&state, "otp-verify-ip", &ip, 30, 60).await?;

    let candidate = hash_otp(&state.config.otp_secret, event_id, &email, &body.code)?;
    let mut redis = state.redis.clone();
    let result = otp::verify(
        &mut redis,
        event_id,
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

    let token = jwt::issue_buyer(&state.config, &email, claims.sid, event_id)?;
    let expires_at = Utc::now() + chrono::Duration::seconds(state.config.buyer_token_ttl_seconds);
    Ok(Json(json!({ "token": token, "expires_at": expires_at })))
}
