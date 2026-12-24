import type { ConfigService } from '@nestjs/config';
import type { MailDriver } from '@statter/config';
import type { InstanceSettingsSnapshot, OAuthProviderName } from '../instance-settings.types';
import { buildSnapshot, type OAuthValues } from './settings-snapshot';

/** The `.env.example` / installer placeholder; it is not a real sender. */
const PLACEHOLDER_FROM_EMAIL = 'noreply@example.com';

const text = (configService: ConfigService, key: string): string =>
  configService.get<string>(key)?.trim() ?? '';

const oauthFromConfig = (configService: ConfigService, provider: OAuthProviderName): OAuthValues => {
  const clientId = text(configService, `oauth.${provider}.clientId`);
  return {
    // Same rule the strategies and guards apply today: a client id switches the provider on.
    enabled: !!clientId,
    clientId,
    clientSecret: text(configService, `oauth.${provider}.clientSecret`),
    redirectUri: text(configService, `oauth.${provider}.redirectUri`),
  };
};

/** The `.env`-derived settings of a cloud deployment, which has no `instance_settings` row. */
export const settingsFromConfig = (configService: ConfigService): InstanceSettingsSnapshot => {
  const fromEmail = text(configService, 'mail.fromEmail');

  return buildSnapshot({
    source: 'env',
    registrationOpen: configService.get<boolean>('deployment.registrationOpen') === true,
    mail: {
      driver: configService.get<MailDriver>('mail.driver') ?? 'resend',
      fromEmail: fromEmail === PLACEHOLDER_FROM_EMAIL ? '' : fromEmail,
      resendApiKey: text(configService, 'mail.resendApiKey'),
      smtp: {
        host: text(configService, 'mail.smtp.host'),
        port: configService.get<number>('mail.smtp.port') ?? 587,
        secure: configService.get<boolean>('mail.smtp.secure') === true,
        requireTls: configService.get<boolean>('mail.smtp.requireTls') !== false,
        user: text(configService, 'mail.smtp.user'),
        password: configService.get<string>('mail.smtp.password') ?? '',
      },
    },
    oauth: {
      google: oauthFromConfig(configService, 'google'),
      github: oauthFromConfig(configService, 'github'),
    },
  });
};
