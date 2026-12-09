use std::env;

use base64::Engine;
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("missing env {0}")]
    Missing(&'static str),
    #[error("invalid env {0}: {1}")]
    Invalid(&'static str, String),
    #[error("weak secret {0}: must be >= 32 chars and not 'change-me' outside dev")]
    WeakSecret(&'static str),
    #[error("invalid QR_SIGNING_KEY: expected base64 of 32 bytes")]
    InvalidQrKey,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub app_env: String,
    pub site_address: String,
    pub public_url: String,
    pub event_id: Uuid,
    pub port: u16,

    pub database_url: String,
    pub db_max_connections: u32,
    pub redis_url: String,

    pub jwt_secret: String,
    pub webhook_secret: String,
    pub otp_secret: String,
    pub qr_signing_key: [u8; 32],

    pub hold_ttl_seconds: i64,
    pub expiry_batch_size: i64,
    pub max_tickets_per_email: i32,
    pub queue_admit_per_second: i64,
    pub queue_max_active: i64,

    pub payment_provider: String,
    pub loadtest_mode: bool,
    pub dev_routes_enabled: bool,
    pub email_qr_early: bool,

    pub smtp_host: String,
    pub smtp_port: u16,
    pub smtp_username: String,
    pub smtp_password: String,
    pub smtp_tls: bool,
    pub mail_from: String,
    pub admin_email: String,

    pub seed_admin_password: String,
    pub seed_gate_password: String,

    pub otp_ttl_seconds: u64,
    pub otp_resend_seconds: u64,
    pub admission_token_ttl_seconds: i64,
    pub buyer_token_ttl_seconds: i64,
    pub staff_token_ttl_seconds: i64,
    pub view_token_days: i64,
    pub webhook_max_skew_seconds: i64,
    pub seat_cache_seconds: u64,
    pub request_timeout_seconds: u64,
}

fn var_or(name: &'static str, default: &str) -> String {
    env::var(name).unwrap_or_else(|_| default.to_string())
}

fn parse<T: std::str::FromStr>(name: &'static str, raw: &str) -> Result<T, ConfigError> {
    raw.parse::<T>()
        .map_err(|_| ConfigError::Invalid(name, raw.to_string()))
}

impl Config {
    pub fn load() -> Result<Self, ConfigError> {
        let app_env = var_or("APP_ENV", "dev");
        let event_id_raw = var_or("EVENT_ID", "00000000-0000-7000-8000-000000000001");
        let event_id = Uuid::parse_str(&event_id_raw)
            .map_err(|e| ConfigError::Invalid("EVENT_ID", e.to_string()))?;

        let jwt_secret = var_or("JWT_SECRET", "change-me");
        let webhook_secret = var_or("WEBHOOK_SECRET", "change-me");
        let otp_secret = var_or("OTP_SECRET", "change-me");
        let qr_raw = var_or("QR_SIGNING_KEY", "change-me");

        if app_env != "dev" {
            for (name, value) in [
                ("JWT_SECRET", jwt_secret.as_str()),
                ("WEBHOOK_SECRET", webhook_secret.as_str()),
                ("OTP_SECRET", otp_secret.as_str()),
            ] {
                if value == "change-me" || value.len() < 32 {
                    return Err(ConfigError::WeakSecret(name));
                }
            }
        }

        let qr_signing_key =
            match base64::engine::general_purpose::STANDARD.decode(qr_raw.as_bytes()) {
                Ok(bytes) if bytes.len() == 32 => {
                    let mut key = [0u8; 32];
                    key.copy_from_slice(&bytes);
                    key
                }
                _ if app_env == "dev" => {
                    tracing::warn!("QR_SIGNING_KEY invalid; using dev fallback key");
                    [7u8; 32]
                }
                _ => return Err(ConfigError::InvalidQrKey),
            };

        let public_url = var_or("PUBLIC_URL", "http://localhost:3002");
        if app_env == "dev"
            && !(public_url.starts_with("http://localhost")
                || public_url.starts_with("http://127.0.0.1")
                || public_url.starts_with("https://localhost")
                || public_url.starts_with("https://127.0.0.1"))
        {
            return Err(ConfigError::Invalid(
                "PUBLIC_URL",
                "APP_ENV=dev is only allowed with a localhost PUBLIC_URL".into(),
            ));
        }

        let payment_provider = var_or("PAYMENT_PROVIDER", "mock");
        if payment_provider != "mock" {
            return Err(ConfigError::Invalid(
                "PAYMENT_PROVIDER",
                "only mock is supported in POC".into(),
            ));
        }

        let loadtest_mode = parse("LOADTEST_MODE", &var_or("LOADTEST_MODE", "false"))?;
        let smtp_host = var_or("SMTP_HOST", "localhost");
        if loadtest_mode && !(app_env == "dev" || app_env == "load") {
            return Err(ConfigError::Invalid(
                "LOADTEST_MODE",
                "only allowed with APP_ENV=dev or APP_ENV=load".into(),
            ));
        }
        if loadtest_mode && smtp_host != "mailpit" {
            return Err(ConfigError::Invalid(
                "LOADTEST_MODE",
                "requires SMTP_HOST=mailpit".into(),
            ));
        }

        let dev_routes_enabled =
            parse("DEV_ROUTES_ENABLED", &var_or("DEV_ROUTES_ENABLED", "false"))?;
        let email_qr_early = parse("EMAIL_QR_EARLY", &var_or("EMAIL_QR_EARLY", "false"))?;
        if dev_routes_enabled && app_env != "dev" {
            return Err(ConfigError::Invalid(
                "DEV_ROUTES_ENABLED",
                "only allowed with APP_ENV=dev".into(),
            ));
        }

        let max_tickets_per_email: i32 = parse(
            "MAX_TICKETS_PER_EMAIL",
            &var_or("MAX_TICKETS_PER_EMAIL", "4"),
        )?;
        if !(1..=4).contains(&max_tickets_per_email) {
            return Err(ConfigError::Invalid(
                "MAX_TICKETS_PER_EMAIL",
                "must be 1..=4".into(),
            ));
        }

        Ok(Self {
            app_env,
            site_address: var_or("SITE_ADDRESS", "localhost"),
            public_url,
            event_id,
            port: parse("PORT", &var_or("PORT", "8080"))?,
            database_url: var_or(
                "DATABASE_URL",
                "postgres://ticketing:change-me@127.0.0.1:5435/ticketing",
            ),
            db_max_connections: parse("DB_MAX_CONNECTIONS", &var_or("DB_MAX_CONNECTIONS", "20"))?,
            redis_url: var_or("REDIS_URL", "redis://127.0.0.1:6381"),
            jwt_secret,
            webhook_secret,
            otp_secret,
            qr_signing_key,
            hold_ttl_seconds: parse("HOLD_TTL_SECONDS", &var_or("HOLD_TTL_SECONDS", "600"))?,
            expiry_batch_size: parse("EXPIRY_BATCH_SIZE", &var_or("EXPIRY_BATCH_SIZE", "500"))?,
            max_tickets_per_email,
            queue_admit_per_second: parse(
                "QUEUE_ADMIT_PER_SECOND",
                &var_or("QUEUE_ADMIT_PER_SECOND", "50"),
            )?,
            queue_max_active: parse("QUEUE_MAX_ACTIVE", &var_or("QUEUE_MAX_ACTIVE", "3000"))?,
            payment_provider,
            loadtest_mode,
            dev_routes_enabled,
            email_qr_early,
            smtp_host,
            smtp_port: parse("SMTP_PORT", &var_or("SMTP_PORT", "1025"))?,
            smtp_username: var_or("SMTP_USERNAME", ""),
            smtp_password: var_or("SMTP_PASSWORD", ""),
            smtp_tls: parse("SMTP_TLS", &var_or("SMTP_TLS", "false"))?,
            mail_from: var_or("MAIL_FROM", "Ticketing POC <noreply@example.com>"),
            admin_email: var_or("ADMIN_EMAIL", "admin@example.com"),
            seed_admin_password: var_or("SEED_ADMIN_PASSWORD", "change-me"),
            seed_gate_password: var_or("SEED_GATE_PASSWORD", "change-me"),
            otp_ttl_seconds: parse("OTP_TTL_SECONDS", &var_or("OTP_TTL_SECONDS", "300"))?,
            otp_resend_seconds: parse("OTP_RESEND_SECONDS", &var_or("OTP_RESEND_SECONDS", "60"))?,
            admission_token_ttl_seconds: parse(
                "ADMISSION_TOKEN_TTL_SECONDS",
                &var_or("ADMISSION_TOKEN_TTL_SECONDS", "900"),
            )?,
            buyer_token_ttl_seconds: parse(
                "BUYER_TOKEN_TTL_SECONDS",
                &var_or("BUYER_TOKEN_TTL_SECONDS", "1800"),
            )?,
            staff_token_ttl_seconds: parse(
                "STAFF_TOKEN_TTL_SECONDS",
                &var_or("STAFF_TOKEN_TTL_SECONDS", "43200"),
            )?,
            view_token_days: parse("VIEW_TOKEN_DAYS", &var_or("VIEW_TOKEN_DAYS", "7"))?,
            webhook_max_skew_seconds: parse(
                "WEBHOOK_MAX_SKEW_SECONDS",
                &var_or("WEBHOOK_MAX_SKEW_SECONDS", "300"),
            )?,
            seat_cache_seconds: parse("SEAT_CACHE_SECONDS", &var_or("SEAT_CACHE_SECONDS", "2"))?,
            request_timeout_seconds: parse(
                "REQUEST_TIMEOUT_SECONDS",
                &var_or("REQUEST_TIMEOUT_SECONDS", "10"),
            )?,
        })
    }

    pub fn is_dev(&self) -> bool {
        self.app_env == "dev"
    }
}
