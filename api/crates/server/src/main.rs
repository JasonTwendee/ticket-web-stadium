#![deny(clippy::unwrap_used, clippy::expect_used)]

mod auth;
mod commands;
mod email;
mod error;
mod http;
mod routes;
mod state;

use std::sync::Arc;

use anyhow::Context;
use clap::{Parser, Subcommand};
use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use domain::config::Config;
use domain::rules::QrService;

use crate::state::AppState;

#[derive(Parser)]
#[command(name = "server", about = "Ticketing POC API")]
struct Cli {
    #[command(subcommand)]
    command: Option<Command>,
}

#[derive(Subcommand)]
enum Command {
    Serve,
    Migrate,
    Seed,
}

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

    let cli = Cli::parse();
    let config = Config::load().context("invalid configuration")?;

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

    match cli.command.unwrap_or(Command::Serve) {
        Command::Migrate => {
            sqlx::migrate!("../../../db/migrations")
                .run(&pool)
                .await
                .context("run migrations")?;
            tracing::info!("migrations applied");
        }
        Command::Seed => {
            commands::seed::run(&pool, &config).await?;
        }
        Command::Serve => {
            let redis_client = redis::Client::open(config.redis_url.clone())?;
            let redis = redis::aio::ConnectionManager::new(redis_client)
                .await
                .context("connect redis")?;
            let qr = Arc::new(QrService::new(&config.qr_signing_key));
            let metrics = Arc::new(http::metrics::Metrics::default());
            let mailer = Arc::new(email::Mailer::new(&config)?);
            let state = AppState {
                db: pool,
                redis,
                config: Arc::new(config),
                qr,
                metrics,
                mailer,
            };
            let app = routes::router(state.clone());
            let listener = tokio::net::TcpListener::bind(("0.0.0.0", state.config.port))
                .await
                .context("bind server")?;
            tracing::info!(port = state.config.port, "server listening");
            axum::serve(listener, app)
                .with_graceful_shutdown(shutdown_signal())
                .await
                .context("serve")?;
        }
    }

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
    tracing::info!("shutdown signal received");
}
