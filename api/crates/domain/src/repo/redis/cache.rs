use redis::aio::ConnectionManager;
use uuid::Uuid;

use crate::error::DomainResult;

fn key(zone_id: i64) -> String {
    format!("seats:{zone_id}")
}

pub async fn get(conn: &mut ConnectionManager, zone_id: i64) -> DomainResult<Option<String>> {
    let value: Option<String> = redis::cmd("GET")
        .arg(key(zone_id))
        .query_async(conn)
        .await?;
    Ok(value)
}

pub async fn set(
    conn: &mut ConnectionManager,
    zone_id: i64,
    value: &str,
    ttl_seconds: u64,
) -> DomainResult<()> {
    let _: () = redis::cmd("SET")
        .arg(key(zone_id))
        .arg(value)
        .arg("EX")
        .arg(ttl_seconds)
        .query_async(conn)
        .await?;
    Ok(())
}

pub async fn invalidate_zone(conn: &mut ConnectionManager, zone_id: i64) -> DomainResult<()> {
    let _: i64 = redis::cmd("DEL")
        .arg(key(zone_id))
        .query_async(conn)
        .await?;
    Ok(())
}

pub fn event_zone_key(event_id: Uuid, zone_id: i64) -> String {
    format!("seats:{event_id}:{zone_id}")
}
