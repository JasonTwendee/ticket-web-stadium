use std::str::FromStr;

use anyhow::{Context, Result};
use domain::config::Config;
use lettre::message::{header::ContentType, Mailbox};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};

pub struct Mailer {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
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
        let from = Mailbox::from_str(&config.mail_from).context("invalid MAIL_FROM")?;
        Ok(Self {
            transport: builder.build(),
            from,
        })
    }

    pub async fn send_otp(&self, to: &str, code: &str) -> Result<()> {
        let to = Mailbox::from_str(to).context("invalid recipient")?;
        let body = format!(
            "Mã xác thực của bạn là: {code}\n\nMã có hiệu lực 5 phút. Không chia sẻ mã này với ai."
        );
        let message = Message::builder()
            .from(self.from.clone())
            .to(to)
            .subject("Mã xác thực mua vé")
            .header(ContentType::TEXT_PLAIN)
            .body(body)?;
        self.transport.send(message).await?;
        Ok(())
    }
}
