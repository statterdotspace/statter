import type { SendMailPayload } from '../mailer.types';

export interface MailTransport {
  /** Throws on failure; `MailerService` decides how to report it. */
  send(payload: SendMailPayload): Promise<void>;
  sendMany(payloads: SendMailPayload[]): Promise<void>;
}
