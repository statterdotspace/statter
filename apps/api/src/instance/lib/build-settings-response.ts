import type {
  InstanceSettingsSnapshot,
  OAuthProviderName,
} from '../../core/modules/instance-settings/instance-settings.types';
import { oauthCallbackUrl } from '../../core/modules/instance-settings/lib/oauth-callback-url';
import { isMailConfigured } from '../../core/modules/mailer/is-mail-configured';

const oauthResponse = (
  snapshot: InstanceSettingsSnapshot,
  provider: OAuthProviderName,
  frontendUrl: string
) => {
  const { enabled, clientId, redirectUri, secretState } = snapshot.oauth[provider];
  return {
    enabled,
    clientId,
    redirectUri: redirectUri || null,
    callbackUrl: oauthCallbackUrl(provider, redirectUri, frontendUrl),
    secretState: { clientSecret: secretState.clientSecret },
  };
};

/**
 * Settings → what an administrator may see. Built field by field (never by spreading the
 * snapshot), so a secret added to the snapshot later cannot leak through this response.
 */
export const buildSettingsResponse = (
  snapshot: InstanceSettingsSnapshot,
  updatedAt: Date | null,
  frontendUrl: string
) => ({
  registrationOpen: snapshot.registrationOpen,
  mail: {
    driver: snapshot.mail.driver,
    fromEmail: snapshot.mail.fromEmail,
    configured: isMailConfigured(snapshot.mail),
    smtp: {
      host: snapshot.mail.smtp.host,
      port: snapshot.mail.smtp.port,
      secure: snapshot.mail.smtp.secure,
      requireTls: snapshot.mail.smtp.requireTls,
      user: snapshot.mail.smtp.user,
    },
    secretState: {
      smtpPassword: snapshot.mail.secretState.smtpPassword,
      resendApiKey: snapshot.mail.secretState.resendApiKey,
    },
  },
  oauth: {
    google: oauthResponse(snapshot, 'google', frontendUrl),
    github: oauthResponse(snapshot, 'github', frontendUrl),
  },
  updatedAt,
});
