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
    this.assertAccepted(await this.client.emails.send(this.toMessage(payload)));
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    this.assertAccepted(
      await this.client.batch.send(payloads.map((payload) => this.toMessage(payload)))
    );
  }

  /** The SDK reports API failures in the result instead of throwing; without this a rejected message looks sent. */
  private assertAccepted(result: { error: { name: string } | null }): void {
    if (!result.error) return;
    // Only the error name: it doubles as a short code and cannot carry the key or the message.
    throw Object.assign(new Error(`Resend rejected the message: ${result.error.name}`), {
      code: result.error.name,
    });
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
