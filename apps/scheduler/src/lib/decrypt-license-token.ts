import { openSecret, openSecretWithKeyring, parseKeyring } from '@statter/utils';

/**
 * Returns null both for "nothing stored" and for "stored but cannot be opened".
 * Callers must tell the two apart via `stored`: an unreadable token is a lost
 * license, not "no license".
 */
export const decryptLicenseToken = (
  stored: string | null,
  env: NodeJS.ProcessEnv = process.env
): string | null => {
  if (!stored?.trim()) return null;
  try {
    let token: string;
    if (stored.startsWith('enc:v1:')) {
      token = openSecret(stored, env['MONITOR_SECRETS_KEY']);
    } else if (stored.startsWith('enc:v2:')) {
      token = openSecretWithKeyring(stored, parseKeyring(env['INTEGRATION_SECRETS_KEYS']));
    } else if (stored.startsWith('enc:')) {
      return null;
    } else {
      token = stored;
    }
    return token.startsWith('stl1.') ? token : null;
  } catch {
    return null;
  }
};
