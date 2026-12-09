pub mod hmac;
pub mod otp;
pub mod qr;
pub mod util;

pub use hmac::{sign_webhook, verify_webhook};
pub use otp::{generate_otp, hash_otp, verify_otp_hash};
pub use qr::{QrPayload, QrService};
pub use util::{normalize_email, request_hash, sha256_hex, validate_phone};
