import type { MailSettings } from '../../instance-settings/instance-settings.types';
import type { MailTransport } from './mail-transport.interface';
import { LogTransport } from './log.transport';
import { ResendTransport } from './resend.transport';
import { SmtpTransport } from './smtp.transport';

export const createMailTransport = (mail: MailSettings): MailTransport => {
  if (mail.driver === 'log') return new LogTransport();

  if (mail.driver === 'smtp') return new SmtpTransport(mail.smtp, mail.fromEmail);

  return new ResendTransport(mail.resendApiKey, mail.fromEmail);
};
