use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use chrono::{Duration, Utc};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

use crate::auth::jwt::{self, Claims};
use crate::auth::password::verify_password;
use crate::error::AppError;
use crate::routes::models::{
    AdminEventResponse, CheckinResponse, CheckinTicket, CreateEventRequest, FirstScan,
    StaffLoginRequest, StatsResponse, UpdateEventRequest,
};
use crate::routes::util;
use crate::state::AppState;
use domain::error::DomainError;
use domain::model::TicketView;
use domain::repo::pg::events::{self, EventUpdate, NewEvent};
use domain::repo::pg::staff;
use domain::repo::pg::stats;
use domain::repo::pg::tickets;

#[derive(Debug, Deserialize)]
pub struct StatsQuery {
    event_id: Option<Uuid>,
}

fn ticket_info(ticket: TicketView) -> CheckinTicket {
    CheckinTicket {
        id: ticket.id,
        zone_name: ticket.zone_name,
        row_label: ticket.row_label,
        seat_number: ticket.seat_number,
        status: ticket.status,
    }
}

fn tenant_id(claims: &Claims) -> Uuid {
    claims.tid.unwrap_or(events::DEFAULT_TENANT_ID)
}

fn slugify(name: &str) -> String {
    let mut slug = String::with_capacity(name.len());
    for character in name.chars() {
        if character.is_ascii_alphanumeric() {
            slug.push(character.to_ascii_lowercase());
        } else if !slug.ends_with('-') {
            slug.push('-');
        }
    }
    let trimmed = slug.trim_matches('-');
    if trimmed.is_empty() {
        "su-kien".to_string()
    } else {
        trimmed.to_string()
    }
}

async fn admin_event_response(
    state: &AppState,
    tenant_id: Uuid,
    event_id: Uuid,
) -> Result<AdminEventResponse, AppError> {
    let mut conn = state.db.acquire().await?;
    let rows = events::list_admin_events(&mut conn, tenant_id).await?;
    match rows.into_iter().find(|row| row.id == event_id) {
        Some(row) => Ok(row.into()),
        None => Err(DomainError::NotFound.into()),
    }
}

pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<StaffLoginRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    let ip = util::client_ip(&headers);
    util::enforce_rate_limit(&state, "staff-login", &ip, 5, 60).await?;

    let mut conn = state.db.acquire().await?;
    let user = staff::find_by_username(&mut conn, &body.username).await?;
    let ok = if let Some(user) = &user {
        let hash = user.password_hash.clone();
        let password = body.password.clone();
        tokio::task::spawn_blocking(move || verify_password(&hash, &password))
            .await
            .map_err(|e| AppError::internal(format!("password task: {e}")))?
    } else {
        false
    };

    let user = user.ok_or_else(|| AppError::from(DomainError::Unauthorized("bad login".into())))?;
    if !ok {
        return Err(DomainError::Unauthorized("bad login".into()).into());
    }

    let token = jwt::issue_staff(&state.config, user.id, user.tenant_id, &user.role)?;
    Ok(Json(json!({ "token": token, "role": user.role })))
}

pub async fn list_events(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<AdminEventResponse>>, AppError> {
    let claims = jwt::require_staff(&headers, &state.config, Some("admin"))?;
    let mut conn = state.db.acquire().await?;
    let rows = events::list_admin_events(&mut conn, tenant_id(&claims)).await?;
    Ok(Json(
        rows.into_iter().map(AdminEventResponse::from).collect(),
    ))
}

pub async fn create_event(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<CreateEventRequest>,
) -> Result<(StatusCode, Json<AdminEventResponse>), AppError> {
    let claims = jwt::require_staff(&headers, &state.config, Some("admin"))?;
    let tenant = tenant_id(&claims);

    let name = body.name.trim();
    if name.is_empty() || name.chars().count() > 160 {
        return Err(DomainError::validation("name must be 1..=160 characters").into());
    }

    let status = body.status.as_deref().unwrap_or("draft");
    if !matches!(status, "draft" | "published" | "archived") {
        return Err(DomainError::validation("invalid event status").into());
    }

    let starts_at = body.starts_at;
    if body.sale_opens_at >= starts_at {
        return Err(DomainError::validation("sale must open before the event").into());
    }
    let qr_reveal_at = body.qr_reveal_at.unwrap_or_else(|| {
        let now = Utc::now();
        if now < starts_at {
            now
        } else {
            starts_at - Duration::hours(1)
        }
    });
    if qr_reveal_at > starts_at {
        return Err(DomainError::validation("QR reveal must be before the event").into());
    }

    let event_id = Uuid::now_v7();
    let short = event_id.simple().to_string();
    let suffix = &short[short.len().saturating_sub(8)..];
    let slug = format!("{}-{}", slugify(name), suffix);
    let description = body
        .description
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("Sự kiện tại sân vận động Quốc gia Mỹ Đình.");
    let poster_url = body
        .poster_url
        .as_deref()
        .map(str::trim)
        .filter(|value| value.starts_with("/images/"))
        .unwrap_or("/images/my-dinh-hero.jpg");
    let category = body
        .category
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("Âm nhạc");
    let venue = body
        .venue
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("Sân vận động Quốc gia Mỹ Đình");
    if let Some(duration) = body.duration_minutes {
        if duration <= 0 {
            return Err(DomainError::validation("duration must be positive").into());
        }
    }
    if let Some(age) = body.age_limit {
        if age < 0 {
            return Err(DomainError::validation("age limit must be non-negative").into());
        }
    }
    let lineup = body.lineup.unwrap_or_else(|| json!([]));
    let gallery = body.gallery.unwrap_or_else(|| json!([]));
    let faq = body.faq.unwrap_or_else(|| json!([]));
    let organizer = body
        .organizer
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());
    let terms = body
        .terms
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());

    let mut tx = state.db.begin().await?;
    let input = NewEvent {
        id: event_id,
        tenant_id: tenant,
        slug: &slug,
        name,
        description,
        poster_url,
        category,
        venue,
        starts_at,
        sale_opens_at: body.sale_opens_at,
        qr_reveal_at,
        status,
        zones: events::DEFAULT_ZONES,
        lineup,
        gallery,
        faq,
        organizer,
        doors_open_at: body.doors_open_at,
        duration_minutes: body.duration_minutes,
        age_limit: body.age_limit,
        terms,
    };
    events::create_event(&mut tx, &input).await?;
    tx.commit().await?;

    let response = admin_event_response(&state, tenant, event_id).await?;
    Ok((StatusCode::CREATED, Json(response)))
}

pub async fn update_event(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(event_id): Path<Uuid>,
    Json(body): Json<UpdateEventRequest>,
) -> Result<Json<AdminEventResponse>, AppError> {
    let claims = jwt::require_staff(&headers, &state.config, Some("admin"))?;
    let tenant = tenant_id(&claims);
    let mut conn = state.db.acquire().await?;
    let current = events::get_event_for_tenant(&mut conn, event_id, tenant)
        .await?
        .ok_or(DomainError::NotFound)?;

    let status = body.status.as_deref().unwrap_or(&current.status);
    if !matches!(status, "draft" | "published" | "archived") {
        return Err(DomainError::validation("invalid event status").into());
    }

    let name = body
        .name
        .as_deref()
        .unwrap_or(&current.name)
        .trim()
        .to_string();
    if name.is_empty() || name.chars().count() > 160 {
        return Err(DomainError::validation("name must be 1..=160 characters").into());
    }

    let description = body.description.clone().or(current.description.clone());
    let poster_url = body.poster_url.clone().or(current.poster_url.clone());
    if let Some(url) = poster_url.as_deref() {
        if !url.starts_with("/images/") {
            return Err(DomainError::validation("poster must be a local /images path").into());
        }
    }
    let category = body.category.clone().or(current.category.clone());
    let venue = body
        .venue
        .as_deref()
        .unwrap_or(&current.venue)
        .trim()
        .to_string();
    if venue.is_empty() {
        return Err(DomainError::validation("venue is required").into());
    }

    let starts_at = body.starts_at.unwrap_or(current.starts_at);
    let sale_opens_at = body.sale_opens_at.unwrap_or(current.sale_opens_at);
    let qr_reveal_at = body.qr_reveal_at.unwrap_or(current.qr_reveal_at);
    if sale_opens_at >= starts_at {
        return Err(DomainError::validation("sale must open before the event").into());
    }
    if qr_reveal_at > starts_at {
        return Err(DomainError::validation("QR reveal must be before the event").into());
    }

    let duration_minutes = body.duration_minutes.or(current.duration_minutes);
    if let Some(duration) = duration_minutes {
        if duration <= 0 {
            return Err(DomainError::validation("duration must be positive").into());
        }
    }
    let age_limit = body.age_limit.or(current.age_limit);
    if let Some(age) = age_limit {
        if age < 0 {
            return Err(DomainError::validation("age limit must be non-negative").into());
        }
    }

    let lineup = body.lineup.clone().unwrap_or(current.lineup.clone());
    let gallery = body.gallery.clone().unwrap_or(current.gallery.clone());
    let faq = body.faq.clone().unwrap_or(current.faq.clone());
    let organizer = body.organizer.clone().or(current.organizer.clone());
    let doors_open_at = body.doors_open_at.or(current.doors_open_at);
    let terms = body.terms.clone().or(current.terms.clone());

    let input = EventUpdate {
        name: &name,
        description: description.as_deref(),
        poster_url: poster_url.as_deref(),
        category: category.as_deref(),
        venue: &venue,
        starts_at,
        sale_opens_at,
        qr_reveal_at,
        status,
        lineup: &lineup,
        gallery: &gallery,
        faq: &faq,
        organizer: organizer.as_deref(),
        doors_open_at,
        duration_minutes,
        age_limit,
        terms: terms.as_deref(),
    };
    let updated = events::update_event(&mut conn, tenant, event_id, &input).await?;
    if updated.is_none() {
        return Err(DomainError::NotFound.into());
    }
    drop(conn);

    let response = admin_event_response(&state, tenant, event_id).await?;
    Ok(Json(response))
}

pub async fn checkin(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<crate::routes::models::CheckinRequest>,
) -> Result<Json<CheckinResponse>, AppError> {
    let claims = jwt::require_staff(&headers, &state.config, None)?;
    let staff_id = claims
        .sub
        .as_deref()
        .and_then(|s| Uuid::parse_str(s).ok())
        .ok_or_else(|| AppError::from(DomainError::Unauthorized("missing staff id".into())))?;
    if body.gate.trim().is_empty() || body.device_id.trim().is_empty() {
        return Err(DomainError::validation("gate and device_id are required").into());
    }

    let payload = match state.qr.verify(&body.qr) {
        Ok(payload) => payload,
        Err(_) => {
            let mut tx = state.db.begin().await?;
            tickets::insert_checkin(
                &mut tx,
                None,
                staff_id,
                &body.gate,
                &body.device_id,
                "invalid_signature",
            )
            .await?;
            tx.commit().await?;
            state.metrics.inc_checkin(false);
            return Ok(Json(CheckinResponse {
                result: "invalid_signature".into(),
                ticket: None,
                first_scan: None,
            }));
        }
    };

    let tenant = tenant_id(&claims);
    let mut conn = state.db.acquire().await?;
    let allowed = match events::get_event(&mut conn, payload.event_id).await {
        Ok(event) => event.tenant_id == tenant,
        Err(_) => false,
    };
    drop(conn);

    if !allowed {
        let mut tx = state.db.begin().await?;
        let existing = tickets::find_ticket_view(&mut tx, payload.ticket_id).await?;
        tickets::insert_checkin(
            &mut tx,
            existing.as_ref().map(|t| t.id),
            staff_id,
            &body.gate,
            &body.device_id,
            "wrong_event",
        )
        .await?;
        tx.commit().await?;
        state.metrics.inc_checkin(false);
        return Ok(Json(CheckinResponse {
            result: "wrong_event".into(),
            ticket: existing.map(ticket_info),
            first_scan: None,
        }));
    }

    let mut tx = state.db.begin().await?;
    let used = tickets::mark_used(&mut tx, payload.ticket_id).await?;
    if used {
        let ticket = tickets::find_ticket_view(&mut tx, payload.ticket_id)
            .await?
            .ok_or_else(|| AppError::internal("ticket disappeared after update"))?;
        tickets::insert_checkin(
            &mut tx,
            Some(payload.ticket_id),
            staff_id,
            &body.gate,
            &body.device_id,
            "accepted",
        )
        .await?;
        tx.commit().await?;
        state.metrics.inc_checkin(true);
        return Ok(Json(CheckinResponse {
            result: "accepted".into(),
            ticket: Some(ticket_info(ticket)),
            first_scan: None,
        }));
    }

    let ticket = tickets::find_ticket_view(&mut tx, payload.ticket_id).await?;
    let (result, first_scan) = match &ticket {
        Some(t) if t.status == "used" => {
            let first = tickets::first_scan(&mut tx, t.id).await?;
            (
                "already_used".to_string(),
                first.map(|(at, gate)| FirstScan { at, gate }),
            )
        }
        Some(t) if t.status == "revoked" => ("revoked".to_string(), None),
        Some(_) => ("not_found".to_string(), None),
        None => ("not_found".to_string(), None),
    };
    tickets::insert_checkin(
        &mut tx,
        ticket.as_ref().map(|t| t.id),
        staff_id,
        &body.gate,
        &body.device_id,
        &result,
    )
    .await?;
    tx.commit().await?;
    state.metrics.inc_checkin(false);

    Ok(Json(CheckinResponse {
        result,
        ticket: ticket.map(ticket_info),
        first_scan,
    }))
}

pub async fn stats(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<StatsQuery>,
) -> Result<Json<StatsResponse>, AppError> {
    let claims = jwt::require_staff(&headers, &state.config, Some("admin"))?;
    let event_id = query.event_id.unwrap_or(state.config.event_id);
    let tenant = tenant_id(&claims);

    let mut conn = state.db.acquire().await?;
    let event = events::get_event_for_tenant(&mut conn, event_id, tenant)
        .await?
        .ok_or(DomainError::NotFound)?;
    let stats = stats::admin_stats(&mut conn, event_id).await?;

    Ok(Json(StatsResponse {
        event_id,
        event_name: event.name,
        revenue: stats.revenue,
        needs_refund_orders: stats.needs_refund_orders,
        duplicate_scans: stats.duplicate_scans,
        zones: stats.zones,
    }))
}
