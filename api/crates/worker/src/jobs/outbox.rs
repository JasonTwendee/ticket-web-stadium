use std::sync::Arc;
use std::time::Duration;

use anyhow::{anyhow, Context};
use chrono::Utc;
use domain::config::Config;
use domain::repo::pg::{events, orders, outbox, tickets};
use jsonwebtoken::{encode, EncodingKey, Header};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use uuid::Uuid;

use crate::email::{qr_png, Mailer, TicketEmailData, TicketEmailItem};

#[derive(Debug, Deserialize)]
struct TicketIssuedPayload {
    order_id: Uuid,
    email: String,
    event_id: Uuid,
    #[allow(dead_code)]
    ticket_ids: Vec<Uuid>,
}

#[derive(Debug, Deserialize)]
struct NeedsRefundPayload {
    order_id: Uuid,
    reason: String,
}

#[derive(Debug, Serialize)]
struct ViewClaims {
    typ: String,
    exp: usize,
    iat: usize,
    oid: Uuid,
}

pub async fn run(pool: PgPool, config: Arc<Config>, mailer: Arc<Mailer>) {
    let mut interval = tokio::time::interval(Duration::from_secs(2));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        interval.tick().await;
        if let Err(err) = drain_once(&pool, &config, &mailer).await {
            tracing::error!(error = %err, "outbox job failed");
        }
    }
}

async fn drain_once(pool: &PgPool, config: &Config, mailer: &Mailer) -> anyhow::Result<()> {
    let mut tx = pool.begin().await?;
    let batch = outbox::claim_batch(&mut tx, 20).await?;
    tx.commit().await?;
    if batch.is_empty() {
        return Ok(());
    }

    for row in batch {
        let result = send_one(pool, config, mailer, &row).await;
        let mut tx = pool.begin().await?;
        match result {
            Ok(()) => outbox::mark_sent(&mut tx, row.id).await?,
            Err(err) => {
                let message = err.to_string();
                tracing::warn!(id = row.id, error = %message, "outbox send failed");
                outbox::mark_failed(&mut tx, row.id, &message, row.attempts).await?;
            }
        }
        tx.commit().await?;
    }
    Ok(())
}

async fn send_one(
    pool: &PgPool,
    config: &Config,
    mailer: &Mailer,
    row: &domain::model::OutboxRow,
) -> anyhow::Result<()> {
    match row.kind.as_str() {
        "tickets_issued" => {
            let payload: TicketIssuedPayload = serde_json::from_value(row.payload.clone())
                .context("bad tickets_issued payload")?;
            let mut conn = pool.acquire().await?;
            let order = orders::get_order(&mut conn, payload.order_id)
                .await?
                .ok_or_else(|| anyhow!("order not found"))?;
            let event = events::get_event(&mut conn, payload.event_id).await?;
            let ticket_rows = tickets::list_tickets(&mut conn, payload.order_id).await?;
            let qr_service = domain::rules::QrService::new(&config.qr_signing_key);
            let reveal = config.email_qr_early || Utc::now() >= event.qr_reveal_at;
            let mut email_tickets = Vec::with_capacity(ticket_rows.len());
            for ticket in &ticket_rows {
                let qr_png = if reveal {
                    Some(qr_png(&qr_service.sign(ticket.id, event.id))?)
                } else {
                    None
                };
                email_tickets.push(TicketEmailItem {
                    seat_label: format!(
                        "{} · {} · ghế {}",
                        ticket.zone_name, ticket.row_label, ticket.seat_number
                    ),
                    ticket_code: ticket.id.to_string(),
                    qr_png,
                });
            }
            let exp = event.starts_at.timestamp() as usize
                + (config.view_token_days.max(1) as usize * 86_400);
            let claims = ViewClaims {
                typ: "view".into(),
                exp,
                iat: Utc::now().timestamp() as usize,
                oid: payload.order_id,
            };
            let token = encode(
                &Header::default(),
                &claims,
                &EncodingKey::from_secret(config.jwt_secret.as_bytes()),
            )?;
            let link = format!(
                "{}/tickets/{}#t={}",
                config.public_url.trim_end_matches('/'),
                payload.order_id,
                token
            );
            let email_data = TicketEmailData {
                event_name: &event.name,
                venue: &event.venue,
                starts_at: event.starts_at,
                items: &email_tickets,
                link: &link,
                qr_reveal_at: event.qr_reveal_at,
            };
            mailer.send_tickets(&payload.email, &email_data).await?;
            let _ = order;
            Ok(())
        }
        "needs_refund" => {
            let payload: NeedsRefundPayload =
                serde_json::from_value(row.payload.clone()).context("bad needs_refund payload")?;
            mailer
                .send_needs_refund(&payload.order_id.to_string(), &payload.reason)
                .await?;
            Ok(())
        }
        other => Err(anyhow!("unknown outbox kind {other}")),
    }
}
