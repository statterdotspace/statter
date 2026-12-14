import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendMailPayload } from './mailer.types';
import { createMailTransport } from './transports/create-mail-transport';
import type { MailTransport } from './transports/mail-transport.interface';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transport: MailTransport;

  constructor(configService: ConfigService) {
    this.transport = createMailTransport(configService);
  }

  async send(payload: SendMailPayload): Promise<void> {
    try {
      await this.transport.send(payload);
    } catch (error) {
      this.logger.error('Failed to send email', error);
    }
  }

  async sendMany(payloads: SendMailPayload[]): Promise<void> {
    try {
      await this.transport.sendMany(payloads);
    } catch (error) {
      this.logger.error('Failed to send emails', error);
    }
  }
}
