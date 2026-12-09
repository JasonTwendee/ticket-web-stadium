use std::sync::Arc;

use anyhow::{anyhow, Context, Result};
use chrono::Utc;
use domain::model::ZoneRow;
use domain::repo::pg::events;
use domain::repo::pg::orders::{self, HoldInput, HoldOutcome};
use domain::repo::pg::payments::{self, WebhookInput, WebhookOutcome};
use domain::repo::pg::{staff, tickets};
use serde_json::json;
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use tokio::sync::Barrier;
use tokio::task::JoinSet;
use uuid::Uuid;

async fn pool() -> Result<PgPool> {
    dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../infra/.env")).ok();
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| {
        "postgres://ticketing:ticketing_dev_password@127.0.0.1:5435/ticketing".to_string()
    });
    let pool = PgPoolOptions::new()
        .max_connections(20)
        .connect(&url)
        .await
        .context("connect test database")?;
    Ok(pool)
}

async fn fixture(pool: &PgPool, kind: &str, count: i32) -> Result<(Uuid, ZoneRow, Vec<i64>)> {
    let event_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO events (id, name, venue, starts_at, sale_opens_at, qr_reveal_at)
        VALUES ($1, 'Test event', 'Test venue', now() + interval '30 days', now() - interval '1 hour', now())
        "#,
    )
    .bind(event_id)
    .execute(pool)
    .await?;

    let zone_id = sqlx::query_scalar::<_, i64>(
        r#"
        INSERT INTO zones (event_id, code, name, kind, price)
        VALUES ($1, 'T', 'Test zone', $2, 100000)
        RETURNING id
        "#,
    )
    .bind(event_id)
    .bind(kind)
    .fetch_one(pool)
    .await?;

    if kind == "seated" {
        sqlx::query(
            "INSERT INTO inventory (zone_id, row_label, seat_number) SELECT $1, 'R01', g FROM generate_series(1,$2) g",
        )
        .bind(zone_id)
        .bind(count)
        .execute(pool)
        .await?;
    } else {
        sqlx::query(
            "INSERT INTO inventory (zone_id, row_label, seat_number) SELECT $1, 'GA', g FROM generate_series(1,$2) g",
        )
        .bind(zone_id)
        .bind(count)
        .execute(pool)
        .await?;
    }

    let mut conn = pool.acquire().await?;
    let zone = events::get_zone(&mut conn, zone_id).await?;
    let ids = sqlx::query_scalar::<_, i64>("SELECT id FROM inventory WHERE zone_id=$1 ORDER BY id")
        .bind(zone_id)
        .fetch_all(&mut *conn)
        .await?;
    Ok((event_id, zone, ids))
}

async fn hold(
    pool: &PgPool,
    event_id: Uuid,
    zone: &ZoneRow,
    email: &str,
    key: &str,
    seats: Option<Vec<i64>>,
    quantity: Option<i32>,
) -> Result<HoldOutcome> {
    let key = format!("{key}-{event_id}");
    let hash = format!("hash-{key}");
    let mut tx = pool.begin().await?;
    let input = HoldInput {
        event_id,
        zone,
        email,
        phone: "0912345678",
        idempotency_key: &key,
        request_hash: &hash,
        seat_ids: seats,
        quantity,
        max_tickets: 4,
        hold_ttl_seconds: 600,
    };
    let outcome = orders::create_hold(&mut tx, &input).await?;
    tx.commit().await?;
    Ok(outcome)
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn one_seat_has_one_winner() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let seat = seats[0];
    let barrier = Arc::new(Barrier::new(50));
    let mut set = JoinSet::new();

    for i in 0..50 {
        let pool = pool.clone();
        let zone = zone.clone();
        let barrier = barrier.clone();
        set.spawn(async move {
            barrier.wait().await;
            let email = format!("race-{i}@example.com");
            let key = format!("race-key-{i}");
            hold(&pool, event_id, &zone, &email, &key, Some(vec![seat]), None).await
        });
    }

    let mut successes = 0;
    while let Some(result) = set.join_next().await {
        if matches!(result, Ok(Ok(HoldOutcome::Created(_)))) {
            successes += 1;
        }
    }
    assert_eq!(successes, 1, "exactly one hold must win");

    let held = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory WHERE id=$1 AND status='held'",
    )
    .bind(seat)
    .fetch_one(&pool)
    .await?;
    assert_eq!(held, 1);
    Ok(())
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn quota_stops_at_four_and_idempotency_replays() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 30).await?;
    let barrier = Arc::new(Barrier::new(10));
    let mut set = JoinSet::new();
    let email = "quota-test@example.com";

    for i in 0..10 {
        let pool = pool.clone();
        let zone = zone.clone();
        let barrier = barrier.clone();
        let seats = seats.clone();
        set.spawn(async move {
            barrier.wait().await;
            let key = format!("quota-key-{i}");
            let selected = vec![seats[i * 2], seats[i * 2 + 1]];
            hold(&pool, event_id, &zone, email, &key, Some(selected), None).await
        });
    }

    let mut successes = 0;
    while let Some(result) = set.join_next().await {
        if matches!(result, Ok(Ok(HoldOutcome::Created(_)))) {
            successes += 1;
        }
    }
    assert_eq!(successes, 2, "two orders of two tickets fit quota");

    let quota = sqlx::query_scalar::<_, i32>(
        "SELECT quantity FROM purchase_quota WHERE event_id=$1 AND email=$2",
    )
    .bind(event_id)
    .bind(email)
    .fetch_one(&pool)
    .await?;
    assert_eq!(quota, 4);

    let first = hold(
        &pool,
        event_id,
        &zone,
        "replay@example.com",
        "same-key",
        Some(vec![seats[28]]),
        None,
    )
    .await?;
    assert!(matches!(first, HoldOutcome::Created(_)));
    let second = hold(
        &pool,
        event_id,
        &zone,
        "replay@example.com",
        "same-key",
        Some(vec![seats[28]]),
        None,
    )
    .await?;
    assert!(matches!(second, HoldOutcome::Replay(_)));

    let count = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM orders WHERE event_id=$1 AND email='replay@example.com'",
    )
    .bind(event_id)
    .fetch_one(&pool)
    .await?;
    assert_eq!(count, 1);
    Ok(())
}

#[tokio::test]
async fn webhook_is_idempotent_and_fulfils() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 2).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "pay@example.com",
        "pay-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };

    let input = WebhookInput {
        provider_txn_id: format!("txn-{event_id}"),
        order_id: order.id,
        amount: order.total,
        status: "succeeded".into(),
        raw_payload: json!({"test": true}),
    };

    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::Processed);

    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::Duplicate);

    let paid = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(order.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(paid, "paid");
    let ticket_count =
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM tickets WHERE order_id=$1")
            .bind(order.id)
            .fetch_one(&pool)
            .await?;
    assert_eq!(ticket_count, 1);
    let payment_count =
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM payments WHERE provider_txn_id=$1")
            .bind(&input.provider_txn_id)
            .fetch_one(&pool)
            .await?;
    assert_eq!(payment_count, 1);
    Ok(())
}

#[tokio::test]
async fn checkin_is_atomic() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "scan@example.com",
        "scan-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };
    let input = WebhookInput {
        provider_txn_id: format!("txn-scan-{event_id}"),
        order_id: order.id,
        amount: order.total,
        status: "succeeded".into(),
        raw_payload: json!({"test": true}),
    };
    let mut tx = pool.begin().await?;
    payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;

    let staff_id = Uuid::now_v7();
    let mut conn = pool.acquire().await?;
    staff::insert_staff(
        &mut conn,
        staff_id,
        &format!("gate-{staff_id}"),
        "x",
        "gate",
    )
    .await?;
    let ticket_id = sqlx::query_scalar::<_, Uuid>("SELECT id FROM tickets WHERE order_id=$1")
        .bind(order.id)
        .fetch_one(&mut *conn)
        .await?;

    let first = tickets::mark_used(&mut conn, ticket_id).await?;
    assert!(first);
    tickets::insert_checkin(
        &mut conn,
        Some(ticket_id),
        staff_id,
        "G1",
        "dev",
        "accepted",
    )
    .await?;
    let second = tickets::mark_used(&mut conn, ticket_id).await?;
    assert!(!second);
    let scan = tickets::first_scan(&mut conn, ticket_id).await?;
    assert!(scan.is_some());
    Ok(())
}

#[tokio::test]
async fn expiry_releases_seat_and_quota() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "expire@example.com",
        "expire-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };

    sqlx::query("UPDATE orders SET expires_at = now() - interval '1 minute' WHERE id=$1")
        .bind(order.id)
        .execute(&pool)
        .await?;

    let mut tx = pool.begin().await?;
    let ids = orders::expired_order_ids(&mut tx, 10).await?;
    if ids.contains(&order.id) {
        orders::release_order(&mut tx, order.id, "expired").await?;
        tx.commit().await?;
    } else {
        // A running dev worker may have released it first; that is also valid.
        tx.rollback().await.ok();
    }

    let status = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(order.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(status, "expired");
    let available = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory WHERE id=$1 AND status='available'",
    )
    .bind(seats[0])
    .fetch_one(&pool)
    .await?;
    assert_eq!(available, 1);
    let quota = sqlx::query_scalar::<_, i32>(
        "SELECT quantity FROM purchase_quota WHERE event_id=$1 AND email='expire@example.com'",
    )
    .bind(event_id)
    .fetch_one(&pool)
    .await?;
    assert_eq!(quota, 0);
    let _ = Utc::now();
    Ok(())
}

#[tokio::test]
async fn amount_mismatch_releases_and_needs_refund() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "mismatch@example.com",
        "mismatch-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };
    let input = WebhookInput {
        provider_txn_id: format!("txn-mismatch-{event_id}"),
        order_id: order.id,
        amount: order.total + 1,
        status: "succeeded".into(),
        raw_payload: json!({"test": "mismatch"}),
    };
    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::AmountMismatch);

    let status = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(order.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(status, "needs_refund");
    let available = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory WHERE id=$1 AND status='available'",
    )
    .bind(seats[0])
    .fetch_one(&pool)
    .await?;
    assert_eq!(available, 1);
    let quota = sqlx::query_scalar::<_, i32>(
        "SELECT quantity FROM purchase_quota WHERE event_id=$1 AND email='mismatch@example.com'",
    )
    .bind(event_id)
    .fetch_one(&pool)
    .await?;
    assert_eq!(quota, 0);
    Ok(())
}

#[tokio::test]
async fn late_payment_reclaims_when_seat_available() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "late-ok@example.com",
        "late-ok-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };

    let mut tx = pool.begin().await?;
    orders::release_order(&mut tx, order.id, "expired").await?;
    tx.commit().await?;

    let input = WebhookInput {
        provider_txn_id: format!("txn-late-ok-{event_id}"),
        order_id: order.id,
        amount: order.total,
        status: "succeeded".into(),
        raw_payload: json!({"test": "late-ok"}),
    };
    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::Reclaimed);

    let status = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(order.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(status, "paid");
    let ticket_count =
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM tickets WHERE order_id=$1")
            .bind(order.id)
            .fetch_one(&pool)
            .await?;
    assert_eq!(ticket_count, 1);
    Ok(())
}

#[tokio::test]
async fn late_payment_needs_refund_when_seat_gone() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let first = hold(
        &pool,
        event_id,
        &zone,
        "late-fail@example.com",
        "late-fail-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let first = match first {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };
    let mut tx = pool.begin().await?;
    orders::release_order(&mut tx, first.id, "expired").await?;
    tx.commit().await?;

    let second = hold(
        &pool,
        event_id,
        &zone,
        "late-winner@example.com",
        "late-winner-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    assert!(matches!(second, HoldOutcome::Created(_)));

    let input = WebhookInput {
        provider_txn_id: format!("txn-late-fail-{event_id}"),
        order_id: first.id,
        amount: first.total,
        status: "succeeded".into(),
        raw_payload: json!({"test": "late-fail"}),
    };
    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &input, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::NeedsRefund);

    let status = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(first.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(status, "needs_refund");
    Ok(())
}

#[tokio::test]
async fn rate_limit_blocks_after_limit() -> Result<()> {
    dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../infra/.env")).ok();
    let url = std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6381".into());
    let client = redis::Client::open(url)?;
    let mut conn = redis::aio::ConnectionManager::new(client).await?;
    let key = format!("test-{}", Uuid::now_v7());
    let first = domain::repo::redis::rate_limit::check(&mut conn, "test", &key, 2, 60).await?;
    let second = domain::repo::redis::rate_limit::check(&mut conn, "test", &key, 2, 60).await?;
    let third = domain::repo::redis::rate_limit::check(&mut conn, "test", &key, 2, 60).await?;
    assert!(first.is_none());
    assert!(second.is_none());
    assert!(third.is_some());
    Ok(())
}

#[tokio::test]
async fn amount_mismatch_after_paid_keeps_invariants() -> Result<()> {
    let pool = pool().await?;
    let (event_id, zone, seats) = fixture(&pool, "seated", 1).await?;
    let outcome = hold(
        &pool,
        event_id,
        &zone,
        "paid-mismatch@example.com",
        "paid-mismatch-key",
        Some(vec![seats[0]]),
        None,
    )
    .await?;
    let order = match outcome {
        HoldOutcome::Created(order) => order,
        _ => return Err(anyhow!("expected created order")),
    };

    let paid = WebhookInput {
        provider_txn_id: format!("paid-{event_id}"),
        order_id: order.id,
        amount: order.total,
        status: "succeeded".into(),
        raw_payload: json!({"test": "paid"}),
    };
    let mut tx = pool.begin().await?;
    payments::apply_webhook(&mut tx, &paid, 4).await?;
    tx.commit().await?;

    let mismatch = WebhookInput {
        provider_txn_id: format!("paid-mismatch-{event_id}"),
        order_id: order.id,
        amount: order.total + 1,
        status: "succeeded".into(),
        raw_payload: json!({"test": "mismatch-after-paid"}),
    };
    let mut tx = pool.begin().await?;
    let result = payments::apply_webhook(&mut tx, &mismatch, 4).await?;
    tx.commit().await?;
    assert_eq!(result, WebhookOutcome::AmountMismatch);

    let status = sqlx::query_scalar::<_, String>("SELECT status FROM orders WHERE id=$1")
        .bind(order.id)
        .fetch_one(&pool)
        .await?;
    assert_eq!(status, "paid", "paid order must stay paid");
    let i2 = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory i JOIN orders o ON o.id=i.order_id WHERE i.status='sold' AND o.status <> 'paid'",
    )
    .fetch_one(&pool)
    .await?;
    assert_eq!(i2, 0);
    let live_tickets = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM tickets WHERE order_id=$1 AND status IN ('valid','used')",
    )
    .bind(order.id)
    .fetch_one(&pool)
    .await?;
    assert_eq!(live_tickets, 1);
    Ok(())
}

#[tokio::test]
async fn queue_skips_ghost_waiters() -> Result<()> {
    dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../infra/.env")).ok();
    let url = std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6381".into());
    let client = redis::Client::open(url)?;
    let mut conn = redis::aio::ConnectionManager::new(client).await?;
    let event_id = Uuid::now_v7();

    let ghost = domain::repo::redis::queue::join(&mut conn, event_id, None).await?;
    let live = domain::repo::redis::queue::join(&mut conn, event_id, None).await?;
    let stale = Utc::now().timestamp() - 120;
    let _: i64 = redis::cmd("ZADD")
        .arg(format!("q:{event_id}:seen"))
        .arg(stale)
        .arg(ghost.to_string())
        .query_async(&mut conn)
        .await?;

    let admitted = domain::repo::redis::queue::admit(&mut conn, event_id, 10, 10, 900).await?;
    assert!(admitted.contains(&live));
    assert!(!admitted.contains(&ghost));

    let ghost_waiting: Option<i64> = redis::cmd("ZRANK")
        .arg(format!("q:{event_id}:waiting"))
        .arg(ghost.to_string())
        .query_async(&mut conn)
        .await?;
    assert!(ghost_waiting.is_none());

    let _: i64 = redis::cmd("DEL")
        .arg(format!("q:{event_id}:waiting"))
        .arg(format!("q:{event_id}:active"))
        .arg(format!("q:{event_id}:seen"))
        .arg(format!("q:{event_id}:seq"))
        .query_async(&mut conn)
        .await?;
    Ok(())
}

#[tokio::test]
async fn otp_attempts_are_atomic() -> Result<()> {
    dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../../infra/.env")).ok();
    let url = std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6381".into());
    let client = redis::Client::open(url)?;
    let mut conn = redis::aio::ConnectionManager::new(client).await?;
    let event_id = Uuid::now_v7();
    let email = "otp-atomic@example.com";
    let correct = "hash-correct";
    domain::repo::redis::otp::store(&mut conn, event_id, email, correct, 300).await?;

    for _ in 0..5 {
        let result =
            domain::repo::redis::otp::verify(&mut conn, event_id, email, "hash-wrong", 300).await?;
        assert!(matches!(
            result,
            domain::repo::redis::otp::VerifyResult::Invalid { .. }
        ));
    }
    let missing =
        domain::repo::redis::otp::verify(&mut conn, event_id, email, correct, 300).await?;
    assert_eq!(
        missing,
        domain::repo::redis::otp::VerifyResult::Missing,
        "OTP must be deleted after 5 wrong attempts"
    );
    Ok(())
}
