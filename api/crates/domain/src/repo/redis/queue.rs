use redis::aio::ConnectionManager;
use uuid::Uuid;

use crate::error::{DomainError, DomainResult};

fn waiting_key(event_id: Uuid) -> String {
    format!("q:{event_id}:waiting")
}
fn active_key(event_id: Uuid) -> String {
    format!("q:{event_id}:active")
}
fn seen_key(event_id: Uuid) -> String {
    format!("q:{event_id}:seen")
}
fn seq_key(event_id: Uuid) -> String {
    format!("q:{event_id}:seq")
}

pub enum QueueState {
    Waiting { position: i64 },
    Admitted { expires_at: i64 },
    NotFound,
}

pub async fn join(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    sid: Option<Uuid>,
) -> DomainResult<Uuid> {
    let sid = sid.unwrap_or_else(Uuid::now_v7);
    let script = r#"
        local waiting = KEYS[1]
        local active = KEYS[2]
        local seq = KEYS[3]
        local seen = KEYS[4]
        local sid = ARGV[1]
        if redis.call('ZSCORE', waiting, sid) then
            redis.call('ZADD', seen, tonumber(ARGV[2]), sid)
            return sid
        end
        if redis.call('ZSCORE', active, sid) then
            return sid
        end
        local n = redis.call('INCR', seq)
        redis.call('ZADD', waiting, n, sid)
        redis.call('ZADD', seen, tonumber(ARGV[2]), sid)
        return sid
    "#;
    let result: String = redis::cmd("EVAL")
        .arg(script)
        .arg(4)
        .arg(waiting_key(event_id))
        .arg(active_key(event_id))
        .arg(seq_key(event_id))
        .arg(seen_key(event_id))
        .arg(sid.to_string())
        .arg(chrono::Utc::now().timestamp())
        .query_async(conn)
        .await?;
    Uuid::parse_str(&result).map_err(|_| DomainError::internal("invalid sid from redis"))
}

pub async fn status(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    sid: Uuid,
) -> DomainResult<QueueState> {
    let active: Option<f64> = redis::cmd("ZSCORE")
        .arg(active_key(event_id))
        .arg(sid.to_string())
        .query_async(conn)
        .await?;
    if let Some(expires) = active {
        return Ok(QueueState::Admitted {
            expires_at: expires as i64,
        });
    }

    let rank: Option<i64> = redis::cmd("ZRANK")
        .arg(waiting_key(event_id))
        .arg(sid.to_string())
        .query_async(conn)
        .await?;
    if let Some(rank) = rank {
        let now = chrono::Utc::now().timestamp();
        let _: i64 = redis::cmd("ZADD")
            .arg(seen_key(event_id))
            .arg(now)
            .arg(sid.to_string())
            .query_async(conn)
            .await?;
        return Ok(QueueState::Waiting { position: rank + 1 });
    }

    Ok(QueueState::NotFound)
}

pub async fn admit(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    admit_per_second: i64,
    max_active: i64,
    token_ttl_seconds: i64,
) -> DomainResult<Vec<Uuid>> {
    let script = r#"
        local active = KEYS[1]
        local waiting = KEYS[2]
        local seen = KEYS[3]
        local now = tonumber(ARGV[1])
        local admit = tonumber(ARGV[2])
        local max_active = tonumber(ARGV[3])
        local expiry = tonumber(ARGV[4])
        local stale = now - 60
        redis.call('ZREMRANGEBYSCORE', active, '-inf', now)
        -- Ghost waiters that stopped polling must not consume active slots.
        local waiting_sids = redis.call('ZRANGE', waiting, 0, -1)
        for _, sid in ipairs(waiting_sids) do
            local seen_at = redis.call('ZSCORE', seen, sid)
            if not seen_at or tonumber(seen_at) < stale then
                redis.call('ZREM', waiting, sid)
                redis.call('ZREM', seen, sid)
            end
        end
        local active_count = redis.call('ZCARD', active)
        local capacity = math.min(admit, max_active - active_count)
        if capacity <= 0 then
            return {}
        end
        local sids = redis.call('ZRANGE', waiting, 0, capacity - 1)
        for _, sid in ipairs(sids) do
            redis.call('ZREM', waiting, sid)
            redis.call('ZREM', seen, sid)
            redis.call('ZADD', active, expiry, sid)
        end
        return sids
    "#;
    let now = chrono::Utc::now().timestamp();
    let expiry = now + token_ttl_seconds;
    let sids: Vec<String> = redis::cmd("EVAL")
        .arg(script)
        .arg(3)
        .arg(active_key(event_id))
        .arg(waiting_key(event_id))
        .arg(seen_key(event_id))
        .arg(now)
        .arg(admit_per_second)
        .arg(max_active)
        .arg(expiry)
        .query_async(conn)
        .await?;
    Ok(sids
        .into_iter()
        .filter_map(|sid| Uuid::parse_str(&sid).ok())
        .collect())
}

pub async fn remove_active(
    conn: &mut ConnectionManager,
    event_id: Uuid,
    sid: Uuid,
) -> DomainResult<()> {
    let _: i64 = redis::cmd("ZREM")
        .arg(active_key(event_id))
        .arg(sid.to_string())
        .query_async(conn)
        .await?;
    Ok(())
}

pub async fn queue_lengths(
    conn: &mut ConnectionManager,
    event_id: Uuid,
) -> DomainResult<(i64, i64)> {
    let waiting: i64 = redis::cmd("ZCARD")
        .arg(waiting_key(event_id))
        .query_async(&mut *conn)
        .await?;
    let active: i64 = redis::cmd("ZCARD")
        .arg(active_key(event_id))
        .query_async(conn)
        .await?;
    Ok((waiting, active))
}
