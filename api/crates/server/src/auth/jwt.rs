use axum::http::{header, HeaderMap};
use chrono::Utc;
use domain::config::Config;
use domain::error::{DomainError, DomainResult};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Claims {
    pub typ: String,
    pub exp: usize,
    pub iat: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sid: Option<Uuid>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub eid: Option<Uuid>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sub: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub oid: Option<Uuid>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub role: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tid: Option<Uuid>,
}

fn now() -> usize {
    Utc::now().timestamp() as usize
}

fn encode_claims(config: &Config, claims: &Claims) -> DomainResult<String> {
    encode(
        &Header::default(),
        claims,
        &EncodingKey::from_secret(config.jwt_secret.as_bytes()),
    )
    .map_err(|e| DomainError::internal(format!("jwt encode: {e}")))
}

pub fn decode_token(config: &Config, token: &str) -> DomainResult<Claims> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = true;
    let data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(config.jwt_secret.as_bytes()),
        &validation,
    )
    .map_err(|e| DomainError::Unauthorized(format!("jwt decode: {e}")))?;
    Ok(data.claims)
}

pub fn issue_admission(
    config: &Config,
    sid: Uuid,
    event_id: Uuid,
    exp: Option<usize>,
) -> DomainResult<String> {
    let iat = now();
    let exp = exp.unwrap_or(iat + config.admission_token_ttl_seconds as usize);
    encode_claims(
        config,
        &Claims {
            typ: "adm".into(),
            exp,
            iat,
            sid: Some(sid),
            eid: Some(event_id),
            sub: None,
            oid: None,
            role: None,
            tid: None,
        },
    )
}

pub fn issue_buyer(
    config: &Config,
    email: &str,
    sid: Option<Uuid>,
    event_id: Uuid,
) -> DomainResult<String> {
    let iat = now();
    encode_claims(
        config,
        &Claims {
            typ: "buyer".into(),
            exp: iat + config.buyer_token_ttl_seconds as usize,
            iat,
            sid,
            eid: Some(event_id),
            sub: Some(email.to_string()),
            oid: None,
            role: None,
            tid: None,
        },
    )
}

pub fn issue_pay(
    config: &Config,
    order_id: Uuid,
    exp: usize,
    sid: Option<Uuid>,
    event_id: Uuid,
) -> DomainResult<String> {
    let iat = now();
    encode_claims(
        config,
        &Claims {
            typ: "pay".into(),
            exp,
            iat,
            sid,
            eid: Some(event_id),
            sub: None,
            oid: Some(order_id),
            role: None,
            tid: None,
        },
    )
}

pub fn issue_customer(config: &Config, email: &str) -> DomainResult<String> {
    let iat = now();
    encode_claims(
        config,
        &Claims {
            typ: "cust".into(),
            exp: iat + 86_400,
            iat,
            sid: None,
            eid: None,
            sub: Some(email.to_string()),
            oid: None,
            role: None,
            tid: None,
        },
    )
}

pub fn require_customer(headers: &HeaderMap, config: &Config) -> DomainResult<Claims> {
    let token =
        bearer(headers).ok_or_else(|| DomainError::Unauthorized("missing bearer".into()))?;
    let claims = decode_token(config, token)?;
    if claims.typ != "cust" {
        return Err(DomainError::Unauthorized("wrong token type".into()));
    }
    Ok(claims)
}

pub fn issue_staff(
    config: &Config,
    staff_id: Uuid,
    tenant_id: Uuid,
    role: &str,
) -> DomainResult<String> {
    let iat = now();
    encode_claims(
        config,
        &Claims {
            typ: "staff".into(),
            exp: iat + config.staff_token_ttl_seconds as usize,
            iat,
            sid: None,
            eid: None,
            sub: Some(staff_id.to_string()),
            oid: None,
            role: Some(role.to_string()),
            tid: Some(tenant_id),
        },
    )
}

fn bearer(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|v| !v.is_empty())
}

pub fn require_admission(headers: &HeaderMap, config: &Config) -> DomainResult<Claims> {
    let token = headers
        .get("x-admission-token")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or(DomainError::NotAdmitted)?;
    let claims = decode_token(config, token)?;
    if claims.typ != "adm" {
        return Err(DomainError::NotAdmitted);
    }
    Ok(claims)
}

pub fn require_buyer(headers: &HeaderMap, config: &Config) -> DomainResult<Claims> {
    let token =
        bearer(headers).ok_or_else(|| DomainError::Unauthorized("missing bearer".into()))?;
    let claims = decode_token(config, token)?;
    if claims.typ != "buyer" {
        return Err(DomainError::Unauthorized("wrong token type".into()));
    }
    Ok(claims)
}

pub fn require_staff(
    headers: &HeaderMap,
    config: &Config,
    role: Option<&str>,
) -> DomainResult<Claims> {
    let token =
        bearer(headers).ok_or_else(|| DomainError::Unauthorized("missing bearer".into()))?;
    let claims = decode_token(config, token)?;
    if claims.typ != "staff" {
        return Err(DomainError::Unauthorized("wrong token type".into()));
    }
    if let Some(role) = role {
        if claims.role.as_deref() != Some(role) {
            return Err(DomainError::Forbidden("wrong staff role".into()));
        }
    }
    Ok(claims)
}

pub fn require_view_or_buyer(headers: &HeaderMap, config: &Config) -> DomainResult<Claims> {
    let token =
        bearer(headers).ok_or_else(|| DomainError::Unauthorized("missing bearer".into()))?;
    let claims = decode_token(config, token)?;
    if claims.typ != "view" && claims.typ != "buyer" {
        return Err(DomainError::Unauthorized("wrong token type".into()));
    }
    Ok(claims)
}
