use chrono::Utc;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use subtle::ConstantTimeEq;

use crate::error::DomainResult;

type HmacSha256 = Hmac<Sha256>;

pub fn sign_webhook(secret: &str, timestamp: i64, body: &[u8]) -> DomainResult<String> {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|_| crate::error::DomainError::internal("invalid hmac key"))?;
    mac.update(timestamp.to_string().as_bytes());
    mac.update(b".");
    mac.update(body);
    Ok(hex::encode(mac.finalize().into_bytes()))
}

pub fn verify_webhook(
    secret: &str,
    timestamp: i64,
    body: &[u8],
    signature: &str,
    max_skew_seconds: i64,
) -> bool {
    let now = Utc::now().timestamp();
    if (now - timestamp).abs() > max_skew_seconds {
        return false;
    }
    let Ok(expected) = sign_webhook(secret, timestamp, body) else {
        return false;
    };
    let expected_bytes = expected.as_bytes();
    let actual_bytes = signature.as_bytes();
    expected_bytes.len() == actual_bytes.len() && expected_bytes.ct_eq(actual_bytes).into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_signature() {
        let ts = Utc::now().timestamp();
        let sig = sign_webhook("secret", ts, b"{\"a\":1}").unwrap_or_default();
        assert!(verify_webhook("secret", ts, b"{\"a\":1}", &sig, 300));
    }

    #[test]
    fn bad_signature() {
        let ts = Utc::now().timestamp();
        assert!(!verify_webhook("secret", ts, b"{}", "deadbeef", 300));
    }

    #[test]
    fn old_timestamp_rejected() {
        let ts = Utc::now().timestamp() - 301;
        let sig = sign_webhook("secret", ts, b"{}").unwrap_or_default();
        assert!(!verify_webhook("secret", ts, b"{}", &sig, 300));
    }
}
