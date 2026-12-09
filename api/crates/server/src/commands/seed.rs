use anyhow::{bail, Context, Result};
use chrono::{Duration, Utc};
use domain::config::Config;
use domain::repo::pg::events::{self, NewEvent, ZoneTemplate, DEFAULT_TENANT_ID, DEFAULT_ZONES};
use serde_json::json;
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::auth::password::hash_password;

const FESTIVAL_ZONES: &[ZoneTemplate] = &[
    ZoneTemplate {
        code: "A",
        name: "Khán đài A",
        kind: "seated",
        rows: 30,
        seats_per_row: 200,
        price: 2_200_000,
    },
    ZoneTemplate {
        code: "B",
        name: "Khán đài B",
        kind: "seated",
        rows: 30,
        seats_per_row: 200,
        price: 1_800_000,
    },
    ZoneTemplate {
        code: "C",
        name: "Khán đài C",
        kind: "seated",
        rows: 20,
        seats_per_row: 200,
        price: 1_000_000,
    },
    ZoneTemplate {
        code: "D",
        name: "Khán đài D",
        kind: "seated",
        rows: 20,
        seats_per_row: 200,
        price: 1_000_000,
    },
    ZoneTemplate {
        code: "VIP",
        name: "Đứng VIP",
        kind: "standing",
        rows: 1,
        seats_per_row: 1_000,
        price: 3_500_000,
    },
    ZoneTemplate {
        code: "GA",
        name: "Đứng GA",
        kind: "standing",
        rows: 1,
        seats_per_row: 5_000,
        price: 1_500_000,
    },
];

const MATCH_ZONES: &[ZoneTemplate] = &[
    ZoneTemplate {
        code: "A",
        name: "Khán đài A",
        kind: "seated",
        rows: 24,
        seats_per_row: 180,
        price: 1_500_000,
    },
    ZoneTemplate {
        code: "B",
        name: "Khán đài B",
        kind: "seated",
        rows: 24,
        seats_per_row: 180,
        price: 1_200_000,
    },
    ZoneTemplate {
        code: "C",
        name: "Khán đài C",
        kind: "seated",
        rows: 18,
        seats_per_row: 180,
        price: 700_000,
    },
    ZoneTemplate {
        code: "D",
        name: "Khán đài D",
        kind: "seated",
        rows: 18,
        seats_per_row: 180,
        price: 700_000,
    },
    ZoneTemplate {
        code: "VIP",
        name: "Đứng VIP",
        kind: "standing",
        rows: 1,
        seats_per_row: 800,
        price: 2_500_000,
    },
    ZoneTemplate {
        code: "GA",
        name: "Đứng GA",
        kind: "standing",
        rows: 1,
        seats_per_row: 4_000,
        price: 500_000,
    },
];

const CLUB_ZONES: &[ZoneTemplate] = &[
    ZoneTemplate {
        code: "A",
        name: "Khu A",
        kind: "seated",
        rows: 20,
        seats_per_row: 150,
        price: 1_200_000,
    },
    ZoneTemplate {
        code: "B",
        name: "Khu B",
        kind: "seated",
        rows: 20,
        seats_per_row: 150,
        price: 900_000,
    },
    ZoneTemplate {
        code: "C",
        name: "Khu C",
        kind: "seated",
        rows: 15,
        seats_per_row: 200,
        price: 700_000,
    },
    ZoneTemplate {
        code: "D",
        name: "Khu D",
        kind: "seated",
        rows: 15,
        seats_per_row: 200,
        price: 700_000,
    },
    ZoneTemplate {
        code: "VIP",
        name: "VIP",
        kind: "standing",
        rows: 1,
        seats_per_row: 500,
        price: 2_000_000,
    },
    ZoneTemplate {
        code: "GA",
        name: "GA",
        kind: "standing",
        rows: 1,
        seats_per_row: 2_000,
        price: 500_000,
    },
];

pub async fn run(pool: &PgPool, config: &Config) -> Result<()> {
    if config.app_env == "production" {
        bail!("refusing to seed when APP_ENV=production");
    }
    if config.app_env != "dev"
        && (config.seed_admin_password == "admin123"
            || config.seed_admin_password == "change-me"
            || config.seed_gate_password == "gate123"
            || config.seed_gate_password == "change-me")
    {
        bail!("refusing default seed passwords outside APP_ENV=dev");
    }

    let admin_hash = hash_password(&config.seed_admin_password)
        .map_err(|e| anyhow::anyhow!("hash admin password: {e}"))?;
    let gate_hash = hash_password(&config.seed_gate_password)
        .map_err(|e| anyhow::anyhow!("hash gate password: {e}"))?;

    let mut tx = pool.begin().await?;
    seed_in_tx(&mut tx, config, &admin_hash, &gate_hash).await?;
    tx.commit().await?;

    tracing::info!("seed completed");
    Ok(())
}

async fn seed_in_tx(
    conn: &mut PgConnection,
    config: &Config,
    admin_hash: &str,
    gate_hash: &str,
) -> Result<()> {
    sqlx::query(
        "TRUNCATE checkins, tickets, payments, order_items, inventory, orders, purchase_quota, outbox, staff_users, zones, events, tenants RESTART IDENTITY CASCADE",
    )
    .execute(&mut *conn)
    .await?;

    sqlx::query("INSERT INTO tenants (id, slug, name) VALUES ($1, $2, $3)")
        .bind(DEFAULT_TENANT_ID)
        .bind("my-dinh")
        .bind("Sân vận động Quốc gia Mỹ Đình")
        .execute(&mut *conn)
        .await?;

    let now = Utc::now();

    let flagship = NewEvent {
        id: config.event_id,
        tenant_id: DEFAULT_TENANT_ID,
        slug: "dem-nhac-my-dinh",
        name: "Đêm nhạc Mỹ Đình",
        description: "Một đêm nhạc đặc biệt tại sân vận động Quốc gia Mỹ Đình, quy tụ những giọng ca được yêu thích và dàn nhạc trực tiếp.",
        poster_url: "/images/my-dinh-hero.jpg",
        category: "Âm nhạc",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(30),
        sale_opens_at: now,
        qr_reveal_at: now,
        status: "published",
        zones: DEFAULT_ZONES,
        lineup: json!([
            {"name": "Mỹ Tâm", "role": "Headliner", "image": "/images/concert-crowd.jpg"},
            {"name": "Hà Anh Tuấn", "role": "Khách mời", "image": "/images/my-dinh-hero.jpg"},
            {"name": "Vũ.", "role": "Indie", "image": "/images/my-dinh-stands.jpg"},
            {"name": "Dàn nhạc Mỹ Đình", "role": "Live band", "image": "/images/my-dinh-exterior.jpg"}
        ]),
        gallery: json!([
            {"url": "/images/my-dinh-hero.jpg", "alt": "Sân Mỹ Đình về đêm"},
            {"url": "/images/concert-crowd.jpg", "alt": "Khán giả và sân khấu"},
            {"url": "/images/my-dinh-stands.jpg", "alt": "Khán đài Mỹ Đình"},
            {"url": "/images/my-dinh-exterior.jpg", "alt": "Sân vận động Quốc gia Mỹ Đình"}
        ]),
        faq: json!([
            {"question": "Mấy giờ mở cổng?", "answer": "Cổng mở lúc 18:00, trước giờ diễn 2 tiếng."},
            {"question": "Có được mang nước vào không?", "answer": "Chỉ được mang chai nhựa trong suốt dưới 500 ml, không có nắp."},
            {"question": "Trẻ em có cần vé không?", "answer": "Trẻ dưới 1,2 m được vào cùng người lớn và không cần vé riêng."},
            {"question": "Tôi có được bán lại vé không?", "answer": "Không. Vé không chuyển nhượng; mỗi email tối đa 4 vé và QR chỉ được quét một lần."}
        ]),
        organizer: Some("Công ty TNHH Vé Mỹ Đình"),
        doors_open_at: Some(now + Duration::days(30) - Duration::hours(2)),
        duration_minutes: Some(180),
        age_limit: Some(12),
        terms: Some("Vé đã mua không hoàn lại trừ khi sự kiện bị hủy. Mỗi mã QR chỉ được sử dụng một lần tại cổng."),
    };
    events::create_event(conn, &flagship).await?;

    let festival = NewEvent {
        id: Uuid::from_u128(0x00000000_0000_7000_8000_000000000002),
        tenant_id: DEFAULT_TENANT_ID,
        slug: "dai-nhac-hoi-my-dinh",
        name: "Đại nhạc hội Mỹ Đình",
        description: "Đêm hội âm nhạc ngoài trời với sân khấu chính, dàn nghệ sĩ khách mời và khu vực đứng GA sôi động.",
        poster_url: "/images/concert-crowd.jpg",
        category: "Âm nhạc",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(45),
        sale_opens_at: now,
        qr_reveal_at: now + Duration::days(44),
        status: "published",
        zones: FESTIVAL_ZONES,
        lineup: json!([
            {"name": "Đại nhạc hội Mỹ Đình", "role": "All-star", "image": "/images/concert-crowd.jpg"},
            {"name": "DJ Mỹ Đình", "role": "Opening", "image": "/images/my-dinh-stands.jpg"},
            {"name": "Ban nhạc Hà Nội", "role": "Live band", "image": "/images/my-dinh-hero.jpg"}
        ]),
        gallery: json!([
            {"url": "/images/concert-crowd.jpg", "alt": "Đại nhạc hội Mỹ Đình"},
            {"url": "/images/my-dinh-hero.jpg", "alt": "Sân khấu chính"},
            {"url": "/images/my-dinh-stands.jpg", "alt": "Khán đài"}
        ]),
        faq: json!([
            {"question": "Khu GA đứng ở đâu?", "answer": "Khu GA nằm đối diện sân khấu chính, có lối vào riêng."},
            {"question": "Có gửi xe không?", "answer": "Có bãi gửi xe tại cổng số 2 và cổng số 4."},
            {"question": "Có được bán lại vé không?", "answer": "Không. Vé gắn với email mua và chỉ được quét một lần tại cổng."}
        ]),
        organizer: Some("Công ty TNHH Vé Mỹ Đình"),
        doors_open_at: Some(now + Duration::days(45) - Duration::hours(3)),
        duration_minutes: Some(240),
        age_limit: Some(16),
        terms: Some("Không mang vật sắc nhọn, đồ uống có cồn hoặc flycam vào sân."),
    };
    events::create_event(conn, &festival).await?;

    let match_event = NewEvent {
        id: Uuid::from_u128(0x00000000_0000_7000_8000_000000000003),
        tenant_id: DEFAULT_TENANT_ID,
        slug: "giao-huu-quoc-te-my-dinh",
        name: "Giao hữu quốc tế Mỹ Đình",
        description:
            "Trận giao hữu quốc tế trên sân Mỹ Đình với đầy đủ các khán đài A, B, C, D và khu VIP.",
        poster_url: "/images/my-dinh-exterior.jpg",
        category: "Thể thao",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(60),
        sale_opens_at: now + Duration::days(5),
        qr_reveal_at: now + Duration::days(59),
        status: "published",
        zones: MATCH_ZONES,
        lineup: json!([]),
        gallery: json!([
            {"url": "/images/my-dinh-exterior.jpg", "alt": "Sân vận động Mỹ Đình"},
            {"url": "/images/my-dinh-stands.jpg", "alt": "Khán đài B"},
            {"url": "/images/my-dinh-hero.jpg", "alt": "Mặt sân Mỹ Đình"}
        ]),
        faq: json!([
            {"question": "Có được mang cờ vào sân?", "answer": "Cờ nhỏ dưới 1 m, không có cán nhọn."},
            {"question": "Mở cổng mấy giờ?", "answer": "Cổng mở trước giờ bóng lăn 90 phút."}
        ]),
        organizer: Some("Liên đoàn Bóng đá Việt Nam"),
        doors_open_at: Some(now + Duration::days(60) - Duration::hours(2)),
        duration_minutes: Some(120),
        age_limit: Some(0),
        terms: Some("Không mang pháo sáng, vật cấm hoặc đồ uống có cồn vào sân."),
    };
    events::create_event(conn, &match_event).await?;

    let indie = NewEvent {
        id: Uuid::from_u128(0x00000000_0000_7000_8000_000000000004),
        tenant_id: DEFAULT_TENANT_ID,
        slug: "indie-night-my-dinh",
        name: "Indie Night Mỹ Đình",
        description: "Một đêm indie ấm cúng tại Mỹ Đình với các ban nhạc trẻ, sân khấu nhỏ và khu GA đứng gần sân khấu.",
        poster_url: "/images/concert-crowd.jpg",
        category: "Âm nhạc",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(12),
        sale_opens_at: now,
        qr_reveal_at: now,
        status: "published",
        zones: CLUB_ZONES,
        lineup: json!([
            {"name": "The Cassette", "role": "Opening", "image": "/images/concert-crowd.jpg"},
            {"name": "Mèo Hoang", "role": "Indie rock", "image": "/images/my-dinh-stands.jpg"},
            {"name": "Hà Nội 1988", "role": "Guest", "image": "/images/my-dinh-hero.jpg"}
        ]),
        gallery: json!([
            {"url": "/images/concert-crowd.jpg", "alt": "Indie Night"},
            {"url": "/images/my-dinh-stands.jpg", "alt": "Khu GA"},
            {"url": "/images/my-dinh-hero.jpg", "alt": "Sân khấu đêm"}
        ]),
        faq: json!([
            {"question": "Có khu ngồi không?", "answer": "Có khu A, B, C, D ngồi và khu GA đứng gần sân khấu."},
            {"question": "Show kéo dài bao lâu?", "answer": "Khoảng 3 giờ, gồm 3 phần biểu diễn."}
        ]),
        organizer: Some("Indie Mỹ Đình Collective"),
        doors_open_at: Some(now + Duration::days(12) - Duration::hours(2)),
        duration_minutes: Some(180),
        age_limit: Some(16),
        terms: Some("Không mang đồ uống có cồn vào khu vực sân khấu."),
    };
    events::create_event(conn, &indie).await?;

    let comedy = NewEvent {
        id: Uuid::from_u128(0x00000000_0000_7000_8000_000000000005),
        tenant_id: DEFAULT_TENANT_ID,
        slug: "hai-kich-cuoi-tuan",
        name: "Hài Kịch Cuối Tuần",
        description: "Đêm hài kịch stand-up với các nghệ sĩ quen thuộc, sân khấu gần gũi và khu VIP ngồi gần sân khấu.",
        poster_url: "/images/my-dinh-stands.jpg",
        category: "Hài kịch",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(20),
        sale_opens_at: now + Duration::days(1),
        qr_reveal_at: now + Duration::days(19),
        status: "published",
        zones: CLUB_ZONES,
        lineup: json!([
            {"name": "MC Duy Anh", "role": "Host", "image": "/images/my-dinh-stands.jpg"},
            {"name": "Trường Giang", "role": "Stand-up", "image": "/images/my-dinh-hero.jpg"},
            {"name": "Lê Nam", "role": "Guest", "image": "/images/concert-crowd.jpg"}
        ]),
        gallery: json!([
            {"url": "/images/my-dinh-stands.jpg", "alt": "Sân khấu hài kịch"},
            {"url": "/images/my-dinh-hero.jpg", "alt": "Khán đài"}
        ]),
        faq: json!([
            {"question": "Chương trình có phù hợp trẻ em?", "answer": "Nội dung dành cho khán giả từ 16 tuổi."},
            {"question": "Có bán đồ uống tại sân?", "answer": "Có quầy đồ uống tại khu vực cổng số 1."}
        ]),
        organizer: Some("Mỹ Đình Comedy Club"),
        doors_open_at: Some(now + Duration::days(20) - Duration::hours(1)),
        duration_minutes: Some(120),
        age_limit: Some(16),
        terms: Some("Không quay phim, chụp ảnh trong khu vực biểu diễn."),
    };
    events::create_event(conn, &comedy).await?;

    let food = NewEvent {
        id: Uuid::from_u128(0x00000000_0000_7000_8000_000000000006),
        tenant_id: DEFAULT_TENANT_ID,
        slug: "le-hoi-am-thuc-my-dinh",
        name: "Lễ hội Ẩm thực Mỹ Đình",
        description: "Lễ hội ẩm thực ngoài trời với hơn 40 gian hàng, khu vui chơi và sân khấu âm nhạc xuyên ngày.",
        poster_url: "/images/my-dinh-exterior.jpg",
        category: "Ẩm thực",
        venue: "Sân vận động Quốc gia Mỹ Đình",
        starts_at: now + Duration::days(75),
        sale_opens_at: now + Duration::days(10),
        qr_reveal_at: now + Duration::days(70),
        status: "published",
        zones: CLUB_ZONES,
        lineup: json!([
            {"name": "40+ gian hàng", "role": "Food zone", "image": "/images/my-dinh-exterior.jpg"},
            {"name": "Sân khấu acoustic", "role": "Live music", "image": "/images/concert-crowd.jpg"},
            {"name": "Khu trò chơi", "role": "Family", "image": "/images/my-dinh-stands.jpg"}
        ]),
        gallery: json!([
            {"url": "/images/my-dinh-exterior.jpg", "alt": "Lễ hội ẩm thực"},
            {"url": "/images/my-dinh-stands.jpg", "alt": "Khu gian hàng"},
            {"url": "/images/concert-crowd.jpg", "alt": "Sân khấu ngoài trời"}
        ]),
        faq: json!([
            {"question": "Vé có bao gồm đồ ăn không?", "answer": "Vé vào cổng; đồ ăn tại các gian hàng thanh toán riêng."},
            {"question": "Có khu cho trẻ em không?", "answer": "Có khu vui chơi gia đình tại cổng số 3."}
        ]),
        organizer: Some("Mỹ Đình Food Festival"),
        doors_open_at: Some(now + Duration::days(75) - Duration::hours(1)),
        duration_minutes: Some(480),
        age_limit: Some(0),
        terms: Some("Mang túi vải hoặc hộp đựng riêng để giảm rác thải nhựa."),
    };
    events::create_event(conn, &food).await?;

    sqlx::query(
        "INSERT INTO staff_users (id, tenant_id, username, password_hash, role) VALUES ($1,$2,'admin',$3,'admin')",
    )
    .bind(Uuid::now_v7())
    .bind(DEFAULT_TENANT_ID)
    .bind(admin_hash)
    .execute(&mut *conn)
    .await?;

    sqlx::query(
        "INSERT INTO staff_users (id, tenant_id, username, password_hash, role) VALUES ($1,$2,'gate1',$3,'gate')",
    )
    .bind(Uuid::now_v7())
    .bind(DEFAULT_TENANT_ID)
    .bind(gate_hash)
    .execute(&mut *conn)
    .await?;

    let flagship_inventory = sqlx::query_scalar::<_, i64>(
        "SELECT count(*) FROM inventory i JOIN zones z ON z.id = i.zone_id WHERE z.event_id = $1",
    )
    .bind(config.event_id)
    .fetch_one(&mut *conn)
    .await?;
    if flagship_inventory != 50_000 {
        bail!("flagship inventory count mismatch: expected 50000, got {flagship_inventory}");
    }

    let total = sqlx::query_scalar::<_, i64>("SELECT count(*) FROM inventory")
        .fetch_one(&mut *conn)
        .await
        .context("count inventory")?;

    tracing::info!(inventory = total, "seed verified");
    Ok(())
}
