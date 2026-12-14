import type { ConfigService } from '@nestjs/config';
import type { MailDriver } from '@statter/config';

/** Outgoing email is actually delivered (`MAIL_DRIVER=log` or missing credentials: it is not). */
export const isMailConfigured = (configService: ConfigService): boolean => {
  const driver = configService.get<MailDriver>('mail.driver') ?? 'resend';
  if (driver === 'log') return false;
  if (driver === 'smtp') return !!configService.get<string>('mail.smtp.host');
  return !!configService.get<string>('mail.resendApiKey');
};
