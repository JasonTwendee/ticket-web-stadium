use redis::aio::ConnectionManager;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::error::DomainResult;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OtpState {
    pub hash: String,
    pub attempts: i32,
}

fn key(event_id: Uuid, email: &str) -> String {
    format!("otp:{event_id}:{email}")
}

pub async fn store(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    email: &str,
    hash: &str,
    ttl_seconds: u64,
) -> DomainResult<()> {
    let state = OtpState {
        hash: hash.to_string(),
        attempts: 0,
    };
    let encoded = serde_json::to_string(&state).unwrap_or_default();
    let _: () = redis::cmd("SET")
        .arg(key(event_id, email))
        .arg(encoded)
        .arg("EX")
        .arg(ttl_seconds)
        .query_async(conn)
        .await?;
    Ok(())
}

pub async fn get(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    email: &str,
) -> DomainResult<Option<OtpState>> {
    let raw: Option<String> = redis::cmd("GET")
        .arg(key(event_id, email))
        .query_async(conn)
        .await?;
    Ok(raw.and_then(|s| serde_json::from_str(&s).ok()))
}

pub async fn store_attempts(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    email: &str,
    state: &OtpState,
    ttl_seconds: u64,
) -> DomainResult<()> {
    let encoded = serde_json::to_string(state).unwrap_or_default();
    let _: () = redis::cmd("SET")
        .arg(key(event_id, email))
        .arg(encoded)
        .arg("EX")
        .arg(ttl_seconds)
        .query_async(conn)
        .await?;
    Ok(())
}

pub async fn delete(conn: &mut ConnectionManager, event_id: Uuid, email: &str) -> DomainResult<()> {
    let _: i64 = redis::cmd("DEL")
        .arg(key(event_id, email))
        .query_async(conn)
        .await?;
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VerifyResult {
    Ok,
    Invalid { attempts: i32 },
    Missing,
}

/// Atomically compare the candidate hash, advance the attempt counter, and
/// delete the OTP when it is valid or exhausted. The remaining TTL is kept.
pub async fn verify(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    email: &str,
    candidate_hash: &str,
    fallback_ttl: u64,
) -> DomainResult<VerifyResult> {
    let script = r#"
        local raw = redis.call('GET', KEYS[1])
        if not raw then
            return {0, 0}
        end
        local state = cjson.decode(raw)
        if state.hash == ARGV[1] then
            redis.call('DEL', KEYS[1])
            return {1, 0}
        end
        state.attempts = (state.attempts or 0) + 1
        if state.attempts >= 5 then
            redis.call('DEL', KEYS[1])
            return {-1, state.attempts}
        end
        local ttl = redis.call('TTL', KEYS[1])
        if ttl < 1 then
            ttl = tonumber(ARGV[2])
        end
        redis.call('SET', KEYS[1], cjson.encode(state), 'EX', ttl)
        return {0, state.attempts}
    "#;
    let result: Vec<i64> = redis::cmd("EVAL")
        .arg(script)
        .arg(1)
        .arg(key(event_id, email))
        .arg(candidate_hash)
        .arg(fallback_ttl)
        .query_async(conn)
        .await?;
    let status = result.first().copied().unwrap_or(0);
    let attempts = result.get(1).copied().unwrap_or(0) as i32;
    Ok(match status {
        1 => VerifyResult::Ok,
        -1 => VerifyResult::Invalid { attempts },
        0 if attempts > 0 => VerifyResult::Invalid { attempts },
        _ => VerifyResult::Missing,
    })
}
