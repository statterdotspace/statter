import { createTransport, type Transporter } from 'nodemailer';
import type { SendMailPayload } from '../mailer.types';
import type { MailTransport } from './mail-transport.interface';

const SMTP_TIMEOUT_MS = 10_000;

export interface SmtpTransportOptions {
  host: string;
  port: number;
  secure: boolean;
  /** Refuse to send in clear text: STARTTLS is mandatory when `secure` (implicit TLS) is off. Defaults to true. */
  requireTls?: boolean;
  user: string;
  password: string;
}

export class SmtpTransport implements MailTransport {
  private readonly transporter: Transporter;

  constructor(
    options: SmtpTransportOptions,
    private readonly fromEmail: string
  ) {
    this.transporter = createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      requireTLS: !options.secure && (options.requireTls ?? true),
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      auth: options.user ? { user: options.user, pass: options.password } : undefined,
    });
  }

  async send(payload: SendMailPayload): Promise<void> {
    await this.transporter.sendMail({
      from: this.fromEmail,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    await Promise.all(payloads.map((payload) => this.send(payload)));
  }
}
