use serde::Serialize;
use sha2::{Digest, Sha256};

pub fn normalize_email(email: &str) -> String {
    email.trim().to_lowercase()
}

pub fn validate_phone(phone: &str) -> bool {
    let bytes = phone.as_bytes();
    bytes.len() == 10 && bytes[0] == b'0' && bytes[1..].iter().all(|b| b.is_ascii_digit())
}

#[derive(Serialize)]
struct HashInput<'a> {
    zone_id: i64,
    phone: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    seat_ids: Option<Vec<i64>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    quantity: Option<i32>,
}

pub fn request_hash(
    zone_id: i64,
    phone: &str,
    seat_ids: Option<&[i64]>,
    quantity: Option<i32>,
) -> String {
    let mut ids = seat_ids.map(|s| s.to_vec());
    if let Some(ref mut ids) = ids {
        ids.sort_unstable();
        ids.dedup();
    }
    let input = HashInput {
        zone_id,
        phone,
        seat_ids: ids,
        quantity,
    };
    let encoded = serde_json::to_vec(&input).unwrap_or_default();
    sha256_hex(&encoded)
}

pub fn sha256_hex(input: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input);
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn email_is_normalized() {
        assert_eq!(normalize_email("  A@B.COM "), "a@b.com");
    }

    #[test]
    fn phone_validation() {
        assert!(validate_phone("0912345678"));
        assert!(!validate_phone("912345678"));
        assert!(!validate_phone("09123456789"));
        assert!(!validate_phone("091234567a"));
    }

    #[test]
    fn hash_is_order_independent() {
        let a = request_hash(1, "0912345678", Some(&[3, 1, 2]), None);
        let b = request_hash(1, "0912345678", Some(&[1, 2, 3]), None);
        assert_eq!(a, b);
    }
}
