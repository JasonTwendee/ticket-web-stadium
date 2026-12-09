use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct EventRow {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub slug: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: String,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub qr_reveal_at: DateTime<Utc>,
    pub status: String,
    pub published_at: Option<DateTime<Utc>>,
    pub lineup: Value,
    pub gallery: Value,
    pub faq: Value,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct EventSummaryRow {
    pub id: Uuid,
    pub slug: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: String,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub min_price: i64,
    pub available: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AdminEventRow {
    pub id: Uuid,
    pub slug: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: String,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub qr_reveal_at: DateTime<Utc>,
    pub status: String,
    pub published_at: Option<DateTime<Utc>>,
    pub zones: i64,
    pub available: i64,
    pub sold: i64,
    pub lineup: Value,
    pub gallery: Value,
    pub faq: Value,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ZoneRow {
    pub id: i64,
    pub event_id: Uuid,
    pub code: String,
    pub name: String,
    pub kind: String,
    pub price: i64,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ZoneView {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub kind: String,
    pub price: i64,
    pub available: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OrderRow {
    pub id: Uuid,
    pub event_id: Uuid,
    pub zone_id: i64,
    pub email: String,
    pub phone: String,
    pub status: String,
    pub quantity: i32,
    pub total: i64,
    pub idempotency_key: String,
    pub request_hash: String,
    pub expires_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub paid_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OrderItemRow {
    pub inventory_id: i64,
    pub row_label: String,
    pub seat_number: i32,
    pub price: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryRow {
    pub id: i64,
    pub zone_id: i64,
    pub row_label: String,
    pub seat_number: i32,
    pub status: String,
    pub order_id: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SeatRow {
    pub id: i64,
    pub row_label: String,
    pub seat_number: i32,
    pub available: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CustomerOrderRow {
    pub id: Uuid,
    pub status: String,
    pub total: i64,
    pub quantity: i32,
    pub created_at: DateTime<Utc>,
    pub paid_at: Option<DateTime<Utc>>,
    pub event_id: Uuid,
    pub event_name: String,
    pub event_starts_at: DateTime<Utc>,
    pub event_poster_url: Option<String>,
    pub event_venue: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TicketView {
    pub id: Uuid,
    pub order_id: Uuid,
    pub inventory_id: i64,
    pub status: String,
    pub issued_at: DateTime<Utc>,
    pub used_at: Option<DateTime<Utc>>,
    pub zone_name: String,
    pub row_label: String,
    pub seat_number: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StaffRow {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub username: String,
    pub password_hash: String,
    pub role: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CheckinRow {
    pub id: i64,
    pub ticket_id: Option<Uuid>,
    pub staff_id: Uuid,
    pub gate: String,
    pub device_id: String,
    pub result: String,
    pub scanned_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StatsZone {
    pub code: String,
    pub sold: i64,
    pub held: i64,
    pub available: i64,
    pub checked_in: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OutboxRow {
    pub id: i64,
    pub kind: String,
    pub payload: Value,
    pub attempts: i32,
    pub next_attempt_at: DateTime<Utc>,
    pub sent_at: Option<DateTime<Utc>>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaymentRow {
    pub id: Uuid,
    pub order_id: Uuid,
    pub provider_txn_id: String,
    pub amount: i64,
    pub status: String,
    pub raw_payload: Value,
    pub created_at: DateTime<Utc>,
}
