module.exports = ({ env }) => {
  const smtpUser = env("SMTP_USER") || env("GMAIL_USER");
  const smtpPass = env("SMTP_PASS") || env("GMAIL_PASS");

  return {
    upload: {
      config: {
        // فيديوهات الدروس من جهاز الأستاذ (حتى ~2GB)
        sizeLimit: 2 * 1024 * 1024 * 1024,
      },
    },
    email: {
      config: {
        provider: "nodemailer",
        providerOptions: {
          host: env("SMTP_HOST", "smtp.gmail.com"),
          port: env.int("SMTP_PORT", 587),
          secure: env.bool("SMTP_SECURE", false),
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        },
        settings: {
          defaultFrom: env(
            "SMTP_FROM",
            smtpUser ? `SignSight <${smtpUser}>` : "SignSight <noreply@signsight.app>"
          ),
          defaultReplyTo: env("SMTP_REPLY_TO", smtpUser),
        },
      },
    },
  };
};
