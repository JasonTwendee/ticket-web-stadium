use std::sync::Arc;

use domain::config::Config;
use domain::rules::QrService;
use redis::aio::ConnectionManager;
use sqlx::PgPool;

use crate::email::Mailer;
use crate::http::metrics::Metrics;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub redis: ConnectionManager,
    pub config: Arc<Config>,
    pub qr: Arc<QrService>,
    pub metrics: Arc<Metrics>,
    pub mailer: Arc<Mailer>,
}
