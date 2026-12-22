import { registerAs } from '@nestjs/config';

export const MAIL_DRIVERS = ['resend', 'smtp', 'log'] as const;
export type MailDriver = (typeof MAIL_DRIVERS)[number];

const parseMailDriver = (raw: string | undefined): MailDriver => {
  const value = raw?.trim().toLowerCase();
  if (!value) return 'resend';
  if ((MAIL_DRIVERS as readonly string[]).includes(value)) return value as MailDriver;
  throw new Error(`Invalid MAIL_DRIVER "${value}". Expected one of: ${MAIL_DRIVERS.join(', ')}`);
};

export default registerAs('mail', () => ({
  driver: parseMailDriver(process.env['MAIL_DRIVER']),
  resendApiKey: process.env['RESEND_API_KEY'] ?? '',
  fromEmail: process.env['MAIL_FROM_EMAIL'] ?? '',
  smtp: {
    host: process.env['SMTP_HOST'] ?? '',
    port: Number(process.env['SMTP_PORT'] ?? 587),
    secure: process.env['SMTP_SECURE'] === 'true',
    // STARTTLS is mandatory unless explicitly disabled (local dev against a plain-text relay).
    requireTls: process.env['SMTP_REQUIRE_TLS'] !== 'false',
    user: process.env['SMTP_USER'] ?? '',
    password: process.env['SMTP_PASSWORD'] ?? '',
  },
}));
