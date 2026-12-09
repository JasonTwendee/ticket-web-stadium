use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use chrono::Utc;
use serde_json::json;
use uuid::Uuid;

use crate::auth::jwt;
use crate::error::AppError;
use crate::routes::models::{CompleteRequest, WebhookPayload};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::repo::pg::orders;
use domain::repo::pg::payments::{self, WebhookInput, WebhookOutcome};
use domain::repo::redis::queue;
use domain::rules::{normalize_email, verify_webhook};

async fn process_payload(
    state: &AppState,
    input: WebhookInput,
) -> Result<WebhookOutcome, AppError> {
    let mut tx = state.db.begin().await?;
    let outcome =
        payments::apply_webhook(&mut tx, &input, state.config.max_tickets_per_email).await?;
    tx.commit().await?;
    state.metrics.inc_payment();
    Ok(outcome)
}

pub async fn pay(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(order_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, AppError> {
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
    if order.status != "pending" {
        return Err(DomainError::OrderNotPending.into());
    }
    let now = util::db_now(&state.db).await?;
    if now >= order.expires_at {
        return Err(DomainError::OrderNotPending.into());
    }

    let token = jwt::issue_pay(
        &state.config,
        order.id,
        order.expires_at.timestamp() as usize,
        buyer.sid,
        order.event_id,
    )?;
    let redirect_url = format!("/mock-gateway#t={token}");
    Ok(Json(json!({ "redirect_url": redirect_url })))
}

pub async fn webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<StatusCode, AppError> {
    let signature = headers
        .get("x-signature")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing signature".into())))?;
    let timestamp = headers
        .get("x-timestamp")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<i64>().ok())
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing timestamp".into())))?;

    if !verify_webhook(
        &state.config.webhook_secret,
        timestamp,
        &body,
        signature,
        state.config.webhook_max_skew_seconds,
    ) {
        return Err(DomainError::Unauthorized("invalid webhook signature".into()).into());
    }

    let payload: WebhookPayload = serde_json::from_slice(&body)
        .map_err(|_| AppError::from(DomainError::validation("invalid webhook body")))?;
    if payload.status != "succeeded" && payload.status != "failed" {
        return Err(DomainError::validation("invalid payment status").into());
    }
    let raw: serde_json::Value = serde_json::from_slice(&body)
        .map_err(|_| AppError::from(DomainError::validation("invalid webhook body")))?;

    let order_id = payload.order_id;
    let input = WebhookInput {
        provider_txn_id: payload.provider_txn_id,
        order_id,
        amount: payload.amount,
        status: payload.status,
        raw_payload: raw,
    };
    process_payload(&state, input).await?;
    if let Ok(mut conn) = state.db.acquire().await {
        if let Ok(Some(order)) = orders::get_order(&mut conn, order_id).await {
            util::invalidate_zone(&state, order.zone_id).await;
        }
    }
    Ok(StatusCode::OK)
}

async fn remove_active_slot(state: &AppState, sid: Option<Uuid>, event_id: Uuid) {
    if let Some(sid) = sid {
        let mut redis = state.redis.clone();
        if let Err(err) = queue::remove_active(&mut redis, event_id, sid).await {
            tracing::warn!(error = %err, "failed to remove active queue slot");
        }
    }
}

pub async fn complete(
    State(state): State<AppState>,
    Json(body): Json<CompleteRequest>,
) -> Result<StatusCode, AppError> {
    let claims = jwt::decode_token(&state.config, &body.pay_token)?;
    if claims.typ != "pay" {
        return Err(DomainError::Unauthorized("wrong token type".into()).into());
    }
    let order_id = claims
        .oid
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing order".into())))?;

    let mut conn = state.db.acquire().await?;
    let order = orders::get_order(&mut conn, order_id)
        .await?
        .ok_or(DomainError::NotFound)?;
    let zone_id = order.zone_id;

    let (status, provider_txn_id) = match body.outcome.as_str() {
        "success" => (
            "succeeded",
            format!("mock-{}-{}", order.id, Utc::now().timestamp_micros()),
        ),
        "fail" => (
            "failed",
            format!("mock-{}-{}", order.id, Utc::now().timestamp_micros()),
        ),
        "delayed" => (
            "succeeded",
            format!("mock-{}-{}", order.id, Utc::now().timestamp_micros()),
        ),
        "duplicate" => (
            "succeeded",
            format!("mock-{}-{}", order.id, Utc::now().timestamp_micros()),
        ),
        _ => return Err(DomainError::validation("invalid outcome").into()),
    };

    let input = WebhookInput {
        provider_txn_id: provider_txn_id.clone(),
        order_id: order.id,
        amount: order.total,
        status: status.to_string(),
        raw_payload: json!({
            "provider_txn_id": provider_txn_id,
            "order_id": order.id,
            "amount": order.total,
            "status": status,
            "source": "mock-gateway"
        }),
    };

    let outcome = body.outcome.clone();
    match outcome.as_str() {
        "success" | "fail" => {
            let result = process_payload(&state, input).await?;
            util::invalidate_zone(&state, zone_id).await;
            if result != WebhookOutcome::Failed {
                remove_active_slot(
                    &state,
                    claims.sid,
                    claims.eid.unwrap_or(state.config.event_id),
                )
                .await;
            }
        }
        "delayed" => {
            let delay = body.delay_seconds.unwrap_or(5).clamp(1, 900);
            let state = state.clone();
            let sid = claims.sid;
            let input = input.clone();
            tokio::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(delay as u64)).await;
                match process_payload(&state, input).await {
                    Ok(result) => {
                        util::invalidate_zone(&state, zone_id).await;
                        if result != WebhookOutcome::Failed {
                            remove_active_slot(
                                &state,
                                sid,
                                claims.eid.unwrap_or(state.config.event_id),
                            )
                            .await;
                        }
                    }
                    Err(err) => tracing::error!(error = ?err, "delayed webhook failed"),
                }
            });
        }
        "duplicate" => {
            for _ in 0..3 {
                let state = state.clone();
                let input = input.clone();
                let sid = claims.sid;
                tokio::spawn(async move {
                    match process_payload(&state, input).await {
                        Ok(result) => {
                            util::invalidate_zone(&state, zone_id).await;
                            if result != WebhookOutcome::Failed {
                                remove_active_slot(
                                    &state,
                                    sid,
                                    claims.eid.unwrap_or(state.config.event_id),
                                )
                                .await;
                            }
                        }
                        Err(err) => tracing::error!(error = ?err, "duplicate webhook failed"),
                    }
                });
            }
        }
        _ => {}
    }

    Ok(StatusCode::ACCEPTED)
}
