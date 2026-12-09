use std::io::Cursor;

use anyhow::{Context, Result};
use chrono::{DateTime, Duration, Utc};
use domain::config::Config;
use lettre::message::header::ContentType;
use lettre::message::{Attachment, Mailbox, MultiPart, SinglePart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};

pub struct TicketEmailItem {
    pub seat_label: String,
    pub ticket_code: String,
    pub qr_png: Option<Vec<u8>>,
}

pub struct TicketEmailData<'a> {
    pub event_name: &'a str,
    pub venue: &'a str,
    pub starts_at: DateTime<Utc>,
    pub items: &'a [TicketEmailItem],
    pub link: &'a str,
    pub qr_reveal_at: DateTime<Utc>,
}

pub struct Mailer {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
    admin_email: String,
}

fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn local_time(value: DateTime<Utc>) -> String {
    (value + Duration::hours(7))
        .format("%H:%M %d/%m/%Y")
        .to_string()
}

pub fn qr_png(value: &str) -> Result<Vec<u8>> {
    let code = qrcode::QrCode::new(value.as_bytes()).context("encode QR")?;
    let image = code
        .render::<image::Luma<u8>>()
        .min_dimensions(240, 240)
        .quiet_zone(true)
        .build();
    let mut bytes = Cursor::new(Vec::new());
    image
        .write_to(&mut bytes, image::ImageFormat::Png)
        .context("write QR PNG")?;
    Ok(bytes.into_inner())
}

impl Mailer {
    pub fn new(config: &Config) -> Result<Self> {
        let builder = if config.smtp_tls {
            AsyncSmtpTransport::<Tokio1Executor>::relay(&config.smtp_host)?.port(config.smtp_port)
        } else {
            AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&config.smtp_host)
                .port(config.smtp_port)
        };
        let builder = if !config.smtp_username.is_empty() {
            builder.credentials(Credentials::new(
                config.smtp_username.clone(),
                config.smtp_password.clone(),
            ))
        } else {
            builder
        };
        let from = config
            .mail_from
            .parse::<Mailbox>()
            .context("invalid MAIL_FROM")?;
        Ok(Self {
            transport: builder.build(),
            from,
            admin_email: config.admin_email.clone(),
        })
    }

    async fn send_plain(&self, to: &str, subject: &str, body: String) -> Result<()> {
        let to = to.parse::<Mailbox>().context("invalid recipient")?;
        let message = Message::builder()
            .from(self.from.clone())
            .to(to)
            .subject(subject)
            .header(ContentType::TEXT_PLAIN)
            .body(body)?;
        self.transport.send(message).await?;
        Ok(())
    }

    pub async fn send_tickets(&self, to: &str, data: &TicketEmailData<'_>) -> Result<()> {
        let to_mailbox = to.parse::<Mailbox>().context("invalid recipient")?;
        let event_name = data.event_name;
        let venue = data.venue;
        let safe_event = escape_html(event_name);
        let safe_venue = escape_html(data.venue);
        let safe_link = escape_html(data.link);
        let start_label = local_time(data.starts_at);
        let reveal_label = local_time(data.qr_reveal_at);
        let items = data.items;
        let link = data.link;
        let has_qr = items.iter().any(|item| item.qr_png.is_some());

        let mut plain = format!(
            "Cảm ơn bạn đã mua vé cho {event_name}.\n\n{venue}\n{start_label}\n\nDanh sách vé:\n"
        );
        for item in items {
            plain.push_str("- ");
            plain.push_str(&item.seat_label);
            plain.push('\n');
        }
        if has_qr {
            plain.push_str(
                "\nMã QR vào cổng được đính kèm trong email này. Mỗi vé chỉ được quét một lần.\n",
            );
        } else {
            plain.push_str(&format!(
                "\nMã QR sẽ mở từ {reveal_label}. Bạn có thể xem vé trực tuyến tại liên kết dưới đây.\n"
            ));
        }
        plain.push_str("\nXem vé trực tuyến: ");
        plain.push_str(link);
        plain.push_str("\n\nVui lòng không chia sẻ mã QR hoặc liên kết này.");

        let mut tickets_html = String::new();
        for (index, item) in items.iter().enumerate() {
            let seat = escape_html(&item.seat_label);
            let code = escape_html(&item.ticket_code);
            tickets_html.push_str(&format!(
                r#"<tr><td style="padding:16px 0;border-top:1px solid #eadfce;">
<div style="font-size:16px;font-weight:700;color:#2a0e0e;">{seat}</div>
<div style="margin-top:4px;font-size:12px;color:#7a6a55;">Mã vé: {code}</div>
{}</td></tr>"#,
                match &item.qr_png {
                    Some(_) => format!(
                        r#"<div style="margin-top:14px;padding:12px;background:#fff8e7;border-radius:12px;text-align:center;">
<img src="cid:qr-{index}" alt="Mã QR vào cổng" width="220" height="220" style="display:inline-block;width:220px;height:220px;" />
<div style="margin-top:8px;font-size:12px;color:#5c4a3f;">Đưa mã này tại cổng để soát vé</div>
</div>"#
                    ),
                    None => format!(
                        r#"<div style="margin-top:12px;padding:12px;background:#fff8e7;border-radius:12px;font-size:13px;color:#5c4a3f;">
Mã QR sẽ mở từ <strong>{reveal_label}</strong>. Bạn có thể xem vé trực tuyến bằng nút bên dưới.
</div>"#
                    ),
                }
            ));
        }

        let html = format!(
            r#"<!doctype html>
<html lang="vi"><body style="margin:0;padding:0;background:#f5ede0;font-family:Arial,Helvetica,sans-serif;color:#2a0e0e;">
<div style="max-width:640px;margin:0 auto;padding:24px 14px;">
  <div style="background:#2a0e0e;border-radius:18px 18px 0 0;padding:24px;color:#fff8e7;">
    <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;color:#ffce00;">VÉ MỸ ĐÌNH</div>
    <h1 style="margin:10px 0 0;font-size:28px;line-height:1.15;">Vé của bạn đã sẵn sàng</h1>
    <p style="margin:10px 0 0;font-size:15px;color:#f4dfc4;">{safe_event}</p>
  </div>
  <div style="background:#ffffff;border-radius:0 0 18px 18px;padding:24px;">
    <p style="margin:0 0 8px;font-size:15px;">Xin chào,</p>
    <p style="margin:0 0 18px;font-size:15px;line-height:1.55;color:#4a382e;">
      Cảm ơn bạn đã mua vé. Dưới đây là thông tin chỗ ngồi và mã QR vào cổng.
    </p>
    <div style="padding:14px 16px;background:#fff8e7;border-radius:12px;font-size:14px;line-height:1.55;">
      <strong>{safe_event}</strong><br />{safe_venue}<br />{start_label}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;">
      {tickets_html}
    </table>
    <div style="margin-top:22px;text-align:center;">
      <a href="{safe_link}" style="display:inline-block;background:#ffce00;color:#3a1212;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:999px;">Xem vé trực tuyến</a>
    </div>
    <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#7a6a55;">
      Mỗi mã QR chỉ được chấp nhận một lần tại cổng. Không chia sẻ mã QR hoặc email này cho người khác.
    </p>
  </div>
  <p style="margin:16px 0 0;text-align:center;font-size:11px;color:#8a7a65;">
    Vé Mỹ Đình · Sân vận động Quốc gia Mỹ Đình
  </p>
</div>
</body></html>"#
        );

        let mut related = MultiPart::related().singlepart(SinglePart::html(html));
        for (index, item) in items.iter().enumerate() {
            if let Some(png) = &item.qr_png {
                related = related.singlepart(
                    Attachment::new_inline(format!("qr-{index}"))
                        .body(png.clone(), ContentType::parse("image/png")?),
                );
            }
        }

        let message = Message::builder()
            .from(self.from.clone())
            .to(to_mailbox)
            .subject(format!("Vé của bạn — {event_name}"))
            .multipart(
                MultiPart::alternative()
                    .singlepart(SinglePart::plain(plain))
                    .multipart(related),
            )?;
        self.transport.send(message).await?;
        Ok(())
    }

    pub async fn send_needs_refund(&self, order_id: &str, reason: &str) -> Result<()> {
        let body = format!(
            "Đơn {order_id} cần xử lý hoàn tiền.\nLý do: {reason}\nVui lòng kiểm tra trang quản trị."
        );
        let subject = format!("Cần hoàn tiền: {order_id}");
        self.send_plain(&self.admin_email, &subject, body).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn qr_png_has_png_signature() -> Result<()> {
        let bytes = qr_png("T1.test-payload.signature")?;
        assert_eq!(&bytes[..8], b"\x89PNG\r\n\x1a\n");
        Ok(())
    }
}
