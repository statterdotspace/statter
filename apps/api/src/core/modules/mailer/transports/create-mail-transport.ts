import type { ConfigService } from '@nestjs/config';
import type { MailDriver } from '@statter/config';
import type { MailTransport } from './mail-transport.interface';
import { LogTransport } from './log.transport';
import { ResendTransport } from './resend.transport';
import { SmtpTransport, type SmtpTransportOptions } from './smtp.transport';

export const createMailTransport = (configService: ConfigService): MailTransport => {
  const driver = configService.get<MailDriver>('mail.driver') ?? 'resend';

  if (driver === 'log') return new LogTransport();

  const fromEmail = configService.getOrThrow<string>('mail.fromEmail');

  if (driver === 'smtp') {
    return new SmtpTransport(configService.getOrThrow<SmtpTransportOptions>('mail.smtp'), fromEmail);
  }

  return new ResendTransport(configService.getOrThrow<string>('mail.resendApiKey'), fromEmail);
};
