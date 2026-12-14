import { createHash } from 'crypto';
import { isSealedSecret, openSecret, sealSecret } from '@statter/utils';

/** First 16 hex chars of sha256(token): safe to show, impossible to reverse. */
export const fingerprintLicense = (token: string): string =>
  createHash('sha256').update(token).digest('hex').slice(0, 16);

/**
 * Seals the license for storage with the monitor secrets key. A missing key is an error, never
 * a silent plaintext write (validate-environment guarantees the key on self-hosted). Plain
 * values already stored by older versions are still read by `openLicenseToken`.
 */
export const sealLicenseToken = (token: string, key: string | undefined): string => {
  if (!key) throw new Error('MONITOR_SECRETS_KEY is required to store the license');
  return sealSecret(token, key);
};

export const openLicenseToken = (stored: string, key: string | undefined): string =>
  isSealedSecret(stored) ? openSecret(stored, key) : stored;
