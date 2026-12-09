use axum::http::{header, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use domain::error::DomainError;
use serde_json::json;

#[derive(Debug)]
pub enum AppError {
    Domain(DomainError),
    Internal(String),
}

impl From<DomainError> for AppError {
    fn from(value: DomainError) -> Self {
        Self::Domain(value)
    }
}

impl From<sqlx::Error> for AppError {
    fn from(value: sqlx::Error) -> Self {
        Self::Domain(DomainError::Db(value))
    }
}

impl From<redis::RedisError> for AppError {
    fn from(value: redis::RedisError) -> Self {
        Self::Domain(DomainError::Redis(value))
    }
}

impl AppError {
    pub fn internal(msg: impl Into<String>) -> Self {
        Self::Internal(msg.into())
    }
}

fn error_response(
    status: StatusCode,
    code: &str,
    message: &str,
    details: Option<serde_json::Value>,
) -> Response {
    let mut error = json!({ "code": code, "message": message });
    if let Some(details) = details {
        error["details"] = details;
    }
    (status, Json(json!({ "error": error }))).into_response()
}

fn retry_response(retry_after: i64) -> Response {
    let mut response = error_response(
        StatusCode::TOO_MANY_REQUESTS,
        "RATE_LIMITED",
        "Bạn thao tác quá nhanh.",
        None,
    );
    if let Ok(value) = retry_after.to_string().parse() {
        response.headers_mut().insert(header::RETRY_AFTER, value);
    }
    response
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match self {
            Self::Domain(err) => match err {
                DomainError::NotFound => {
                    error_response(StatusCode::NOT_FOUND, "NOT_FOUND", "Không tìm thấy.", None)
                }
                DomainError::Validation(msg) => error_response(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION",
                    &format!("Thông tin chưa hợp lệ: {msg}"),
                    None,
                ),
                DomainError::Unauthorized(msg) => {
                    tracing::debug!(reason = %msg, "unauthorized");
                    error_response(
                        StatusCode::UNAUTHORIZED,
                        "UNAUTHORIZED",
                        "Phiên đã hết, vui lòng xác thực lại.",
                        None,
                    )
                }
                DomainError::Forbidden(msg) => {
                    tracing::debug!(reason = %msg, "forbidden");
                    error_response(
                        StatusCode::FORBIDDEN,
                        "FORBIDDEN",
                        "Bạn không có quyền.",
                        None,
                    )
                }
                DomainError::NotAdmitted => error_response(
                    StatusCode::FORBIDDEN,
                    "NOT_ADMITTED",
                    "Bạn chưa đến lượt.",
                    None,
                ),
                DomainError::SaleNotOpen => error_response(
                    StatusCode::FORBIDDEN,
                    "SALE_NOT_OPEN",
                    "Chưa đến giờ mở bán.",
                    None,
                ),
                DomainError::SeatUnavailable(ids) => error_response(
                    StatusCode::CONFLICT,
                    "SEAT_UNAVAILABLE",
                    "Ghế bạn chọn vừa có người giữ.",
                    Some(json!({ "seat_ids": ids })),
                ),
                DomainError::SoldOut => error_response(
                    StatusCode::CONFLICT,
                    "SOLD_OUT",
                    "Khu này không còn đủ vé.",
                    None,
                ),
                DomainError::QuotaExceeded => error_response(
                    StatusCode::CONFLICT,
                    "QUOTA_EXCEEDED",
                    "Mỗi email mua tối đa 4 vé.",
                    None,
                ),
                DomainError::OrderNotPending => error_response(
                    StatusCode::CONFLICT,
                    "ORDER_NOT_PENDING",
                    "Đơn không còn hiệu lực.",
                    None,
                ),
                DomainError::IdempotencyMismatch => error_response(
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "IDEMPOTENCY_MISMATCH",
                    "Yêu cầu bị trùng, vui lòng thử lại.",
                    None,
                ),
                DomainError::IdempotencyRace => {
                    tracing::warn!("idempotency race");
                    error_response(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "SERVICE_UNAVAILABLE",
                        "Hệ thống đang bận, thử lại sau.",
                        None,
                    )
                }
                DomainError::OtpInvalid => error_response(
                    StatusCode::BAD_REQUEST,
                    "OTP_INVALID",
                    "Mã không đúng hoặc đã hết hạn.",
                    None,
                ),
                DomainError::RateLimited { retry_after } => retry_response(retry_after),
                DomainError::ServiceUnavailable(msg) => {
                    tracing::warn!(reason = %msg, "service unavailable");
                    error_response(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "SERVICE_UNAVAILABLE",
                        "Hệ thống đang bận, thử lại sau.",
                        None,
                    )
                }
                DomainError::Db(err) => {
                    tracing::error!(error = %err, "database error");
                    error_response(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "SERVICE_UNAVAILABLE",
                        "Hệ thống đang bận, thử lại sau.",
                        None,
                    )
                }
                DomainError::Redis(err) => {
                    tracing::error!(error = %err, "redis error");
                    error_response(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "SERVICE_UNAVAILABLE",
                        "Hệ thống đang bận, thử lại sau.",
                        None,
                    )
                }
                DomainError::Internal(msg) => {
                    tracing::error!(error = %msg, "internal error");
                    error_response(
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "INTERNAL",
                        "Có lỗi xảy ra.",
                        None,
                    )
                }
            },
            Self::Internal(msg) => {
                tracing::error!(error = %msg, "internal error");
                error_response(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "INTERNAL",
                    "Có lỗi xảy ra.",
                    None,
                )
            }
        }
    }
}
