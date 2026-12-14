import { Resend } from 'resend';
import type { SendMailPayload } from '../mailer.types';
import type { MailTransport } from './mail-transport.interface';

export class ResendTransport implements MailTransport {
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly fromEmail: string
  ) {
    this.client = new Resend(apiKey);
  }

  async send(payload: SendMailPayload): Promise<void> {
    await this.client.emails.send(this.toMessage(payload));
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    await this.client.batch.send(payloads.map((payload) => this.toMessage(payload)));
  }

  private toMessage(payload: SendMailPayload) {
    return {
      from: this.fromEmail,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    };
  }
}
