import { Logger } from '@nestjs/common';
import type { SendMailPayload } from '../mailer.types';
import type { MailTransport } from './mail-transport.interface';

/**
 * For operators without a mail server: nothing is sent, the message is written to the log so
 * OTP codes and invitation links stay reachable. This is the only place a mail body is logged.
 */
export class LogTransport implements MailTransport {
  private readonly logger = new Logger(LogTransport.name);

  async send(payload: SendMailPayload): Promise<void> {
    this.logger.warn(
      `MAIL_DRIVER=log: email not sent. To: ${payload.to}. Subject: ${payload.subject}\n${payload.text ?? payload.html}`
    );
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    for (const payload of payloads) await this.send(payload);
  }
}
