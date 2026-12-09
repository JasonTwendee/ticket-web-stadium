use thiserror::Error;

pub type DomainResult<T> = Result<T, DomainError>;

#[derive(Debug, Error)]
pub enum DomainError {
    #[error("not found")]
    NotFound,
    #[error("validation: {0}")]
    Validation(String),
    #[error("unauthorized: {0}")]
    Unauthorized(String),
    #[error("forbidden: {0}")]
    Forbidden(String),
    #[error("not admitted")]
    NotAdmitted,
    #[error("sale not open")]
    SaleNotOpen,
    #[error("seat unavailable: {0:?}")]
    SeatUnavailable(Vec<i64>),
    #[error("sold out")]
    SoldOut,
    #[error("quota exceeded")]
    QuotaExceeded,
    #[error("order is not pending")]
    OrderNotPending,
    #[error("idempotency mismatch")]
    IdempotencyMismatch,
    #[error("idempotency race")]
    IdempotencyRace,
    #[error("otp invalid")]
    OtpInvalid,
    #[error("rate limited")]
    RateLimited { retry_after: i64 },
    #[error("service unavailable: {0}")]
    ServiceUnavailable(String),
    #[error("database error")]
    Db(#[from] sqlx::Error),
    #[error("redis error")]
    Redis(#[from] redis::RedisError),
    #[error("internal error: {0}")]
    Internal(String),
}

impl DomainError {
    pub fn validation(msg: impl Into<String>) -> Self {
        Self::Validation(msg.into())
    }

    pub fn internal(msg: impl Into<String>) -> Self {
        Self::Internal(msg.into())
    }
}
