import type { ConfigService } from '@nestjs/config';
import type { InstanceSettingsOrm } from '@statter/database';
import {
  openSecretWithKeyring,
  parseKeyring,
  sealSecretWithKeyring,
  type SecretKeyring,
} from '@statter/utils';
import type { SecretState } from '../instance-settings.types';

const KEYRING_PREFIX = 'enc:v2:';

export const getSettingsKeyring = (configService: ConfigService): SecretKeyring =>
  parseKeyring(configService.get<string>('integrations.secretsKeys'));

export const sealSetting = (plaintext: string, keyring: SecretKeyring): string =>
  sealSecretWithKeyring(plaintext, keyring);

/** An empty column is `unset`; a value that does not open (lost key, corrupt) is `unreadable`. */
export const openSetting = (
  sealed: string | null,
  keyring: SecretKeyring
): { value: string; state: SecretState } => {
  if (!sealed) return { value: '', state: 'unset' };
  try {
    return { value: openSecretWithKeyring(sealed, keyring), state: 'set' };
  } catch {
    return { value: '', state: 'unreadable' };
  }
};

export const SECRET_COLUMNS = [
  'mailSmtpPasswordEnc',
  'mailResendApiKeyEnc',
  'oauthGoogleClientSecretEnc',
  'oauthGithubClientSecretEnc',
] as const;

/** Re-seals every readable secret that was written with a non-active key; empty when none is. */
export const resealPatch = (
  row: Pick<InstanceSettingsOrm, (typeof SECRET_COLUMNS)[number]>,
  keyring: SecretKeyring
): Partial<Record<(typeof SECRET_COLUMNS)[number], string>> => {
  const patch: Partial<Record<(typeof SECRET_COLUMNS)[number], string>> = {};
  for (const column of SECRET_COLUMNS) {
    const sealed = row[column];
    if (!isSealedWithOldKey(sealed, keyring)) continue;
    const opened = openSetting(sealed, keyring);
    if (opened.state === 'set') patch[column] = sealSetting(opened.value, keyring);
  }
  return patch;
};

/** True when a sealed value was written with a key other than the active one. */
export const isSealedWithOldKey = (sealed: string | null, keyring: SecretKeyring): boolean => {
  if (!sealed?.startsWith(KEYRING_PREFIX)) return false;
  const rest = sealed.slice(KEYRING_PREFIX.length);
  return rest.slice(0, rest.indexOf(':')) !== keyring.activeKeyId;
};
