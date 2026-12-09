use base64::Engine;
use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::error::{DomainError, DomainResult};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct QrPayload {
    #[serde(rename = "t")]
    pub ticket_id: Uuid,
    #[serde(rename = "e")]
    pub event_id: Uuid,
}

#[derive(Clone)]
pub struct QrService {
    signing: SigningKey,
    verifying: VerifyingKey,
}

impl QrService {
    pub fn new(key: &[u8; 32]) -> Self {
        let signing = SigningKey::from_bytes(key);
        let verifying = signing.verifying_key();
        Self { signing, verifying }
    }

    pub fn sign(&self, ticket_id: Uuid, event_id: Uuid) -> String {
        let payload = QrPayload {
            ticket_id,
            event_id,
        };
        let payload_json = serde_json::to_vec(&payload).unwrap_or_default();
        let payload_b64 = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(payload_json);
        let message = format!("T1.{payload_b64}");
        let signature = self.signing.sign(message.as_bytes());
        let sig_b64 = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(signature.to_bytes());
        format!("{message}.{sig_b64}")
    }

    pub fn verify(&self, qr: &str) -> DomainResult<QrPayload> {
        let mut parts = qr.split('.');
        let prefix = parts
            .next()
            .ok_or_else(|| DomainError::validation("invalid qr"))?;
        let payload_b64 = parts
            .next()
            .ok_or_else(|| DomainError::validation("invalid qr"))?;
        let sig_b64 = parts
            .next()
            .ok_or_else(|| DomainError::validation("invalid qr"))?;
        if parts.next().is_some() || prefix != "T1" {
            return Err(DomainError::validation("invalid qr"));
        }
        let sig_bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
            .decode(sig_b64)
            .map_err(|_| DomainError::validation("invalid qr"))?;
        let signature =
            Signature::from_slice(&sig_bytes).map_err(|_| DomainError::validation("invalid qr"))?;
        let message = format!("T1.{payload_b64}");
        self.verifying
            .verify(message.as_bytes(), &signature)
            .map_err(|_| DomainError::validation("invalid qr"))?;
        let payload_bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
            .decode(payload_b64)
            .map_err(|_| DomainError::validation("invalid qr"))?;
        serde_json::from_slice(&payload_bytes).map_err(|_| DomainError::validation("invalid qr"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sign_and_verify_roundtrip() {
        let service = QrService::new(&[3u8; 32]);
        let ticket = Uuid::now_v7();
        let event = Uuid::now_v7();
        let qr = service.sign(ticket, event);
        let parsed = service.verify(&qr).expect("valid qr");
        assert_eq!(parsed.ticket_id, ticket);
        assert_eq!(parsed.event_id, event);
    }

    #[test]
    fn tampered_qr_fails() {
        let service = QrService::new(&[4u8; 32]);
        let mut qr = service.sign(Uuid::now_v7(), Uuid::now_v7());
        qr.push('x');
        assert!(service.verify(&qr).is_err());
    }
}
