import { Injectable, Logger } from '@nestjs/common';
import { InstanceSettingsProvider } from '../instance-settings/instance-settings.provider';
import { fingerprintMail } from '../instance-settings/lib/settings-snapshot';
import { SendMailPayload } from './mailer.types';
import { createMailTransport } from './transports/create-mail-transport';
import { LogTransport } from './transports/log.transport';
import type { MailTransport } from './transports/mail-transport.interface';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transport: MailTransport | null = null;
  private transportFingerprint = '';

  constructor(private readonly settings: InstanceSettingsProvider) {}

  async send(payload: SendMailPayload): Promise<void> {
    try {
      await this.currentTransport().send(payload);
    } catch (error) {
      this.logger.error('Failed to send email', error);
    }
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    try {
      await this.currentTransport().sendMany(payloads);
    } catch (error) {
      this.logger.error('Failed to send emails', error);
    }
  }

  /** Rebuilt only when the mail settings changed, so an edit applies without a restart. */
  private currentTransport(): MailTransport {
    const { mail } = this.settings.snapshot();
    const fingerprint = fingerprintMail(mail);
    if (this.transport && fingerprint === this.transportFingerprint) return this.transport;

    try {
      this.transport = createMailTransport(mail);
    } catch (error) {
      // Half-filled settings (e.g. no key yet) must not take the API down: codes go to the log.
      this.logger.error('Failed to build the mail transport; falling back to the log', error);
      this.transport = new LogTransport();
    }
    this.transportFingerprint = fingerprint;
    return this.transport;
  }
}
