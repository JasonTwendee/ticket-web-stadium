use hmac::{Hmac, Mac};
use rand::rngs::OsRng;
use rand::RngCore;
use sha2::Sha256;
use subtle::ConstantTimeEq;
use uuid::Uuid;

use crate::error::DomainResult;

type HmacSha256 = Hmac<Sha256>;

pub fn generate_otp() -> String {
    let mut rng = OsRng;
    format!("{:06}", rng.next_u32() % 1_000_000)
}

pub fn hash_otp(secret: &str, event_id: Uuid, email: &str, code: &str) -> DomainResult<String> {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|_| crate::error::DomainError::internal("invalid hmac key"))?;
    mac.update(event_id.to_string().as_bytes());
    mac.update(b":");
    mac.update(email.as_bytes());
    mac.update(b":");
    mac.update(code.as_bytes());
    Ok(hex::encode(mac.finalize().into_bytes()))
}

pub fn verify_otp_hash(expected_hex: &str, actual_hex: &str) -> bool {
    let a = expected_hex.as_bytes();
    let b = actual_hex.as_bytes();
    a.len() == b.len() && a.ct_eq(b).into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn otp_is_six_digits() {
        let code = generate_otp();
        assert_eq!(code.len(), 6);
        assert!(code.chars().all(|c| c.is_ascii_digit()));
    }

    #[test]
    fn hash_verifies() {
        let event = Uuid::now_v7();
        let hash = hash_otp("secret", event, "a@b.com", "123456").unwrap_or_default();
        assert!(verify_otp_hash(&hash, &hash));
        assert!(!verify_otp_hash(&hash, "00"));
    }
}
