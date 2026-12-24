import type { MailSettings } from '../../core/modules/instance-settings/instance-settings.types';
import type { OAuthValues } from '../../core/modules/instance-settings/lib/settings-snapshot';

type MailLike = Pick<MailSettings, 'driver' | 'fromEmail' | 'resendApiKey'> & {
  smtp: Pick<MailSettings['smtp'], 'host'>;
};

/** What is missing for the chosen driver; empty means the settings are complete. */
export const validateMailSettings = (mail: MailLike): string[] => {
  if (mail.driver === 'log') return [];

  const problems: string[] = [];
  if (!mail.fromEmail) problems.push('fromEmail is required');
  if (mail.driver === 'smtp' && !mail.smtp.host) problems.push('smtp.host is required');
  if (mail.driver === 'resend' && !mail.resendApiKey) problems.push('resendApiKey is required');
  return problems;
};

/** An enabled provider needs both halves of its credentials. */
export const validateOAuthSettings = (
  values: Pick<OAuthValues, 'enabled' | 'clientId' | 'clientSecret'>
): string[] => {
  if (!values.enabled) return [];

  const problems: string[] = [];
  if (!values.clientId) problems.push('clientId is required to enable the provider');
  if (!values.clientSecret) problems.push('clientSecret is required to enable the provider');
  return problems;
};
