import { createTransport } from 'nodemailer';
import type { SendMailPayload } from '../mailer.types';
import { resolveSmtpHost } from '../smtp-host-guard';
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
  constructor(
    private readonly options: SmtpTransportOptions,
    private readonly fromEmail: string,
    private readonly resolveHost: (host: string) => Promise<string> = resolveSmtpHost
  ) {}

  /**
   * Resolves and vets the host on every send, then connects to that very address; `servername`
   * keeps SNI and certificate checks on the configured name.
   */
  private async createTransporter() {
    const { options } = this;
    return createTransport({
      host: await this.resolveHost(options.host),
      servername: options.host,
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
    const transporter = await this.createTransporter();
    await transporter.sendMail({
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
