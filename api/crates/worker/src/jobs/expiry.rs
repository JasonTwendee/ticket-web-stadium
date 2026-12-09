use std::sync::Arc;
use std::time::Duration;

use domain::config::Config;
use domain::error::DomainError;
use domain::repo::pg::orders;
use sqlx::PgPool;

pub async fn run(pool: PgPool, config: Arc<Config>) {
    let mut interval = tokio::time::interval(Duration::from_secs(10));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        interval.tick().await;
        if let Err(err) = expire_once(&pool, &config).await {
            tracing::error!(error = %err, "expiry job failed");
        }
    }
}

async fn expire_once(pool: &PgPool, config: &Config) -> anyhow::Result<()> {
    let batch = config.expiry_batch_size.clamp(1, 5000);
    let mut total_released = 0usize;

    loop {
        let mut tx = pool.begin().await?;
        let ids = orders::expired_order_ids(&mut tx, batch).await?;
        if ids.is_empty() {
            tx.commit().await?;
            break;
        }
        let selected = ids.len();
        for id in ids {
            match orders::release_order(&mut tx, id, "expired").await {
                Ok(_) => total_released += 1,
                Err(DomainError::OrderNotPending) | Err(DomainError::NotFound) => {}
                Err(err) => {
                    tx.rollback().await.ok();
                    return Err(err.into());
                }
            }
        }
        tx.commit().await?;
        if selected < batch as usize {
            break;
        }
    }

    if total_released > 0 {
        tracing::info!(released = total_released, "expired holds released");
    }
    Ok(())
}
