use sqlx::PgConnection;
use uuid::Uuid;

use crate::error::DomainResult;
use crate::model::StaffRow;

pub async fn find_by_username(
    conn: &mut PgConnection,
    username: &str,
) -> DomainResult<Option<StaffRow>> {
    let row = sqlx::query_as::<_, StaffRow>(
        "SELECT id, tenant_id, username, password_hash, role FROM staff_users WHERE username = $1",
    )
    .bind(username)
    .fetch_optional(conn)
    .await?;
    Ok(row)
}

pub async fn insert_staff(
    conn: &mut PgConnection,
    id: Uuid,
    username: &str,
    password_hash: &str,
    role: &str,
) -> DomainResult<()> {
    sqlx::query("INSERT INTO staff_users (id, username, password_hash, role) VALUES ($1,$2,$3,$4)")
        .bind(id)
        .bind(username)
        .bind(password_hash)
        .bind(role)
        .execute(conn)
        .await?;
    Ok(())
}
