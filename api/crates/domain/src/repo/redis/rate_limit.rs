use redis::aio::ConnectionManager;

use crate::error::DomainResult;

/// Fixed-window limiter. Returns Some(retry_after_seconds) when limited.
pub async fn check(
    conn: &mut ConnectionManager,
    scope: &str,
    key: &str,
    limit: i64,
    window_seconds: u64,
) -> DomainResult<Option<i64>> {
    let redis_key = format!("rl:{scope}:{key}:{window_seconds}");
    let script = r#"
        local key = KEYS[1]
        local limit = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local count = redis.call('INCR', key)
        if count == 1 then
            redis.call('EXPIRE', key, window)
        end
        local ttl = redis.call('TTL', key)
        if count > limit then
            return ttl
        end
        return 0
    "#;
    let retry_after: i64 = redis::cmd("EVAL")
        .arg(script)
        .arg(1)
        .arg(redis_key)
        .arg(limit)
        .arg(window_seconds)
        .query_async(conn)
        .await?;
    if retry_after > 0 {
        Ok(Some(retry_after))
    } else {
        Ok(None)
    }
}
