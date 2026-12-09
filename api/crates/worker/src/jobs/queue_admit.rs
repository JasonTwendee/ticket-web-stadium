use std::sync::Arc;
use std::time::Duration;

use domain::config::Config;
use domain::repo::pg::events;
use domain::repo::redis::queue;
use redis::aio::ConnectionManager;
use sqlx::PgPool;

pub async fn run(pool: PgPool, mut redis: ConnectionManager, config: Arc<Config>) {
    let mut interval = tokio::time::interval(Duration::from_secs(1));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        interval.tick().await;
        match admit_once(&pool, &mut redis, &config).await {
            Ok(count) if count > 0 => tracing::info!(count, "queue admitted"),
            Ok(_) => {}
            Err(err) => tracing::error!(error = %err, "queue admit failed"),
        }
    }
}

async fn admit_once(
    pool: &PgPool,
    redis: &mut ConnectionManager,
    config: &Config,
) -> anyhow::Result<usize> {
    let mut conn = pool.acquire().await?;
    let event_ids = events::list_queue_events(&mut conn).await?;
    drop(conn);

    let mut admitted = 0;
    for event_id in event_ids {
        let sids = queue::admit(
            redis,
            event_id,
            config.queue_admit_per_second,
            config.queue_max_active,
            config.admission_token_ttl_seconds,
        )
        .await?;
        admitted += sids.len();
    }
    Ok(admitted)
}
