pub mod auth;
pub mod customer;
pub mod dev;
pub mod events;
pub mod health;
pub mod models;
pub mod orders;
pub mod payments;
pub mod queue;
pub mod staff;
pub mod tickets;
pub mod util;
pub mod zones;

use std::time::Duration;

use axum::http::{HeaderName, StatusCode};
use axum::routing::{get, patch, post};
use axum::Router;
use tower::ServiceBuilder;
use tower_http::catch_panic::CatchPanicLayer;
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};
use tower_http::timeout::TimeoutLayer;
use tower_http::trace::TraceLayer;

use crate::state::AppState;

pub fn router(state: AppState) -> Router {
    let request_id_header = HeaderName::from_static("x-request-id");
    let timeout = Duration::from_secs(state.config.request_timeout_seconds);

    let api = Router::new()
        .route("/queue/join", post(queue::join))
        .route("/queue/status", get(queue::status))
        .route("/auth/otp", post(auth::otp))
        .route("/auth/verify", post(auth::verify))
        .route("/customer/otp", post(customer::otp))
        .route("/customer/verify", post(customer::verify))
        .route("/customer/orders", get(customer::orders))
        .route("/events", get(events::list))
        .route("/events/{id}", get(events::get_event))
        .route("/zones/{id}/seats", get(zones::seats))
        .route("/orders", post(orders::create))
        .route("/orders/{id}", get(orders::get))
        .route("/orders/{id}/cancel", post(orders::cancel))
        .route("/orders/{id}/pay", post(payments::pay))
        .route("/orders/{id}/tickets", get(tickets::list))
        .route("/orders/{id}/resend", post(tickets::resend))
        .route("/mock-gateway/complete", post(payments::complete))
        .route("/payments/webhook", post(payments::webhook))
        .route("/staff/login", post(staff::login))
        .route("/checkin", post(staff::checkin))
        .route(
            "/admin/events",
            get(staff::list_events).post(staff::create_event),
        )
        .route("/admin/events/{id}", patch(staff::update_event))
        .route("/admin/stats", get(staff::stats))
        .route("/dev/admission", post(dev::admission));

    Router::new()
        .route("/healthz", get(health::healthz))
        .route("/readyz", get(health::readyz))
        .route("/metrics", get(health::metrics))
        .nest("/api/v1", api)
        .layer(
            ServiceBuilder::new()
                .layer(CatchPanicLayer::new())
                .layer(SetRequestIdLayer::new(
                    request_id_header.clone(),
                    MakeRequestUuid,
                ))
                .layer(PropagateRequestIdLayer::new(request_id_header))
                .layer(TraceLayer::new_for_http())
                .layer(RequestBodyLimitLayer::new(64 * 1024))
                .layer(TimeoutLayer::with_status_code(
                    StatusCode::REQUEST_TIMEOUT,
                    timeout,
                )),
        )
        .with_state(state)
}
