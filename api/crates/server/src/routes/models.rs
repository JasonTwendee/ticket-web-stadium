use chrono::{DateTime, Utc};
use domain::model::{
    AdminEventRow, EventRow, EventSummaryRow, OrderItemRow, OrderRow, StatsZone, TicketView,
    ZoneView,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct CreateOrder {
    pub zone_id: i64,
    pub phone: String,
    pub seat_ids: Option<Vec<i64>>,
    pub quantity: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct OrderItemResponse {
    pub inventory_id: i64,
    pub row_label: String,
    pub seat_number: i32,
    pub price: i64,
}

#[derive(Debug, Serialize)]
pub struct OrderResponse {
    pub id: Uuid,
    pub status: String,
    pub total: i64,
    pub quantity: i32,
    pub expires_at: DateTime<Utc>,
    pub server_time: DateTime<Utc>,
    pub items: Vec<OrderItemResponse>,
}

impl OrderResponse {
    pub fn from_parts(
        order: &OrderRow,
        items: Vec<OrderItemRow>,
        server_time: DateTime<Utc>,
    ) -> Self {
        Self {
            id: order.id,
            status: order.status.clone(),
            total: order.total,
            quantity: order.quantity,
            expires_at: order.expires_at,
            server_time,
            items: items
                .into_iter()
                .map(|item| OrderItemResponse {
                    inventory_id: item.inventory_id,
                    row_label: item.row_label,
                    seat_number: item.seat_number,
                    price: item.price,
                })
                .collect(),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct EventResponse {
    pub id: Uuid,
    pub slug: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: String,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub server_time: DateTime<Utc>,
    pub zones: Vec<ZoneView>,
    pub lineup: serde_json::Value,
    pub gallery: serde_json::Value,
    pub faq: serde_json::Value,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

impl EventResponse {
    pub fn from_parts(event: &EventRow, zones: Vec<ZoneView>, server_time: DateTime<Utc>) -> Self {
        Self {
            id: event.id,
            slug: event.slug.clone(),
            name: event.name.clone(),
            description: event.description.clone(),
            poster_url: event.poster_url.clone(),
            category: event.category.clone(),
            venue: event.venue.clone(),
            starts_at: event.starts_at,
            sale_opens_at: event.sale_opens_at,
            server_time,
            zones,
            lineup: event.lineup.clone(),
            gallery: event.gallery.clone(),
            faq: event.faq.clone(),
            organizer: event.organizer.clone(),
            doors_open_at: event.doors_open_at,
            duration_minutes: event.duration_minutes,
            age_limit: event.age_limit,
            terms: event.terms.clone(),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct EventSummaryResponse {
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

impl From<EventSummaryRow> for EventSummaryResponse {
    fn from(row: EventSummaryRow) -> Self {
        Self {
            id: row.id,
            slug: row.slug,
            name: row.name,
            description: row.description,
            poster_url: row.poster_url,
            category: row.category,
            venue: row.venue,
            starts_at: row.starts_at,
            sale_opens_at: row.sale_opens_at,
            min_price: row.min_price,
            available: row.available,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct EventListResponse {
    pub server_time: DateTime<Utc>,
    pub events: Vec<EventSummaryResponse>,
}

#[derive(Debug, Serialize)]
pub struct AdminEventResponse {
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
    pub lineup: serde_json::Value,
    pub gallery: serde_json::Value,
    pub faq: serde_json::Value,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

impl From<AdminEventRow> for AdminEventResponse {
    fn from(row: AdminEventRow) -> Self {
        Self {
            id: row.id,
            slug: row.slug,
            name: row.name,
            description: row.description,
            poster_url: row.poster_url,
            category: row.category,
            venue: row.venue,
            starts_at: row.starts_at,
            sale_opens_at: row.sale_opens_at,
            qr_reveal_at: row.qr_reveal_at,
            status: row.status,
            published_at: row.published_at,
            zones: row.zones,
            available: row.available,
            sold: row.sold,
            lineup: row.lineup,
            gallery: row.gallery,
            faq: row.faq,
            organizer: row.organizer,
            doors_open_at: row.doors_open_at,
            duration_minutes: row.duration_minutes,
            age_limit: row.age_limit,
            terms: row.terms,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct CreateEventRequest {
    pub name: String,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: Option<String>,
    pub starts_at: DateTime<Utc>,
    pub sale_opens_at: DateTime<Utc>,
    pub qr_reveal_at: Option<DateTime<Utc>>,
    pub status: Option<String>,
    pub lineup: Option<serde_json::Value>,
    pub gallery: Option<serde_json::Value>,
    pub faq: Option<serde_json::Value>,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateEventRequest {
    pub status: Option<String>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub poster_url: Option<String>,
    pub category: Option<String>,
    pub venue: Option<String>,
    pub starts_at: Option<DateTime<Utc>>,
    pub sale_opens_at: Option<DateTime<Utc>>,
    pub qr_reveal_at: Option<DateTime<Utc>>,
    pub lineup: Option<serde_json::Value>,
    pub gallery: Option<serde_json::Value>,
    pub faq: Option<serde_json::Value>,
    pub organizer: Option<String>,
    pub doors_open_at: Option<DateTime<Utc>>,
    pub duration_minutes: Option<i32>,
    pub age_limit: Option<i32>,
    pub terms: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SeatMapResponse {
    pub zone_id: i64,
    pub seats: Vec<(i64, String, i32, i32)>,
}

#[derive(Debug, Deserialize)]
pub struct QueueJoin {
    pub event_id: Uuid,
    pub sid: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct QueueStatusQuery {
    pub event_id: Uuid,
    pub sid: Uuid,
}

#[derive(Debug, Deserialize)]
pub struct OtpRequest {
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct VerifyRequest {
    pub email: String,
    pub code: String,
}

#[derive(Debug, Deserialize)]
pub struct WebhookPayload {
    pub provider_txn_id: String,
    pub order_id: Uuid,
    pub amount: i64,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct CompleteRequest {
    pub pay_token: String,
    pub outcome: String,
    pub delay_seconds: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct CustomerOtpRequest {
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct CustomerVerifyRequest {
    pub email: String,
    pub code: String,
}

#[derive(Debug, Serialize)]
pub struct CustomerTicketResponse {
    pub id: Uuid,
    pub zone_name: String,
    pub row_label: String,
    pub seat_number: i32,
    pub status: String,
    pub qr: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct CustomerOrderResponse {
    pub id: Uuid,
    pub status: String,
    pub total: i64,
    pub quantity: i32,
    pub created_at: DateTime<Utc>,
    pub event_id: Uuid,
    pub event_name: String,
    pub event_starts_at: DateTime<Utc>,
    pub event_poster_url: Option<String>,
    pub event_venue: String,
    pub tickets: Vec<CustomerTicketResponse>,
}

#[derive(Debug, Deserialize)]
pub struct StaffLoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
pub struct CheckinRequest {
    pub qr: String,
    pub gate: String,
    pub device_id: String,
}

#[derive(Debug, Serialize)]
pub struct TicketResponse {
    pub id: Uuid,
    pub zone_name: String,
    pub row_label: String,
    pub seat_number: i32,
    pub status: String,
    pub qr: Option<String>,
    pub qr_reveal_at: DateTime<Utc>,
}

impl TicketResponse {
    pub fn from_ticket(
        ticket: TicketView,
        qr: Option<String>,
        qr_reveal_at: DateTime<Utc>,
    ) -> Self {
        Self {
            id: ticket.id,
            zone_name: ticket.zone_name,
            row_label: ticket.row_label,
            seat_number: ticket.seat_number,
            status: ticket.status,
            qr,
            qr_reveal_at,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct CheckinTicket {
    pub id: Uuid,
    pub zone_name: String,
    pub row_label: String,
    pub seat_number: i32,
    pub status: String,
}

#[derive(Debug, Serialize)]
pub struct CheckinResponse {
    pub result: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ticket: Option<CheckinTicket>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_scan: Option<FirstScan>,
}

#[derive(Debug, Serialize)]
pub struct FirstScan {
    pub at: DateTime<Utc>,
    pub gate: String,
}

#[derive(Debug, Serialize)]
pub struct StatsResponse {
    pub event_id: Uuid,
    pub event_name: String,
    pub revenue: i64,
    pub needs_refund_orders: i64,
    pub duplicate_scans: i64,
    pub zones: Vec<StatsZone>,
}
