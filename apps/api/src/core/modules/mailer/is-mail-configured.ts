import type { MailSettings } from '../instance-settings/instance-settings.types';

/** Outgoing email is actually delivered (driver `log` or missing credentials: it is not). */
export const isMailConfigured = (mail: MailSettings): boolean => {
  if (mail.driver === 'log') return false;
  if (mail.driver === 'smtp') return !!mail.smtp.host;
  return !!mail.resendApiKey;
};
