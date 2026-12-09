#![deny(clippy::unwrap_used, clippy::expect_used)]

mod email;
mod jobs;

use std::sync::Arc;

use anyhow::Context;
use domain::config::Config;
use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    dotenvy::from_filename("../infra/.env").ok();
    dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../infra/.env")).ok();

    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,sqlx=warn".into()),
        )
        .with(tracing_subscriber::fmt::layer().json())
        .init();

    let config = Arc::new(Config::load().context("invalid configuration")?);
    let pool = PgPoolOptions::new()
        .max_connections(config.db_max_connections)
        .acquire_timeout(std::time::Duration::from_secs(3))
        .after_connect(|conn, _| {
            Box::pin(async move {
                sqlx::query("SET TIME ZONE 'UTC'").execute(conn).await?;
                Ok(())
            })
        })
        .connect(&config.database_url)
        .await
        .context("connect postgres")?;

    let redis_client = redis::Client::open(config.redis_url.clone())?;
    let redis = redis::aio::ConnectionManager::new(redis_client)
        .await
        .context("connect redis")?;

    let mailer = Arc::new(email::Mailer::new(&config)?);

    tracing::info!("worker started");
    let expiry = tokio::spawn(jobs::expiry::run(pool.clone(), config.clone()));
    let outbox = tokio::spawn(jobs::outbox::run(pool.clone(), config.clone(), mailer));
    let admit = tokio::spawn(jobs::queue_admit::run(pool.clone(), redis, config.clone()));

    shutdown_signal().await;
    tracing::info!("worker shutting down");
    expiry.abort();
    outbox.abort();
    admit.abort();
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            signal.recv().await;
        } else {
            std::future::pending::<()>().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
