import type { SecretKeyring } from '@statter/utils';
import type { InstanceSettingsPatch } from '../../core/modules/instance-settings/instance-settings.service';
import type { OAuthProviderName } from '../../core/modules/instance-settings/instance-settings.types';
import { sealSetting } from '../../core/modules/instance-settings/lib/settings-secrets';
import type { UpdateMailSettingsDto } from '../dto/request/update-mail-settings.dto';
import type { UpdateOAuthSettingsDto } from '../dto/request/update-oauth-settings.dto';

const sealed = (value: string | null, keyring: SecretKeyring): string | null =>
  value === null ? null : sealSetting(value, keyring);

/** Only the columns the request names. An untouched (even unreadable) secret is never rewritten. */
const defined = <T extends object>(values: T): Partial<T> =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;

export const mailRowPatch = (
  patch: UpdateMailSettingsDto,
  keyring: SecretKeyring
): InstanceSettingsPatch =>
  defined({
    mailDriver: patch.driver,
    mailFromEmail: patch.fromEmail,
    mailSmtpHost: patch.smtp?.host,
    mailSmtpPort: patch.smtp?.port,
    mailSmtpSecure: patch.smtp?.secure,
    mailSmtpRequireTls: patch.smtp?.requireTls,
    mailSmtpUser: patch.smtp?.user,
    mailSmtpPasswordEnc:
      patch.smtp?.password === undefined ? undefined : sealed(patch.smtp.password, keyring),
    mailResendApiKeyEnc:
      patch.resendApiKey === undefined ? undefined : sealed(patch.resendApiKey, keyring),
  });

export const oauthRowPatch = (
  provider: OAuthProviderName,
  patch: UpdateOAuthSettingsDto,
  keyring: SecretKeyring
): InstanceSettingsPatch => {
  const secret =
    patch.clientSecret === undefined ? undefined : sealed(patch.clientSecret, keyring);

  return provider === 'google'
    ? defined({
        oauthGoogleEnabled: patch.enabled,
        oauthGoogleClientId: patch.clientId,
        oauthGoogleClientSecretEnc: secret,
        oauthGoogleRedirectUri: patch.redirectUri,
      })
    : defined({
        oauthGithubEnabled: patch.enabled,
        oauthGithubClientId: patch.clientId,
        oauthGithubClientSecretEnc: secret,
        oauthGithubRedirectUri: patch.redirectUri,
      });
};
