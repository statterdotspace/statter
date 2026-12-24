/**
 * Write-only secrets: the API never returns them, so the form only tracks what the user wants
 * done with the stored value.
 */
export type SecretMode = 'keep' | 'replace' | 'clear';

export interface SecretFieldValue {
  mode: SecretMode;
  value: string;
}

export const KEEP_SECRET: SecretFieldValue = { mode: 'keep', value: '' };

/**
 * What to send for the field: `undefined` leaves the stored secret alone (the key is omitted),
 * a string replaces it, `null` clears it. An empty replacement counts as nothing typed, since
 * the API rejects `""`.
 */
export const toSecretPayload = (field: SecretFieldValue): string | null | undefined => {
  if (field.mode === 'clear') return null;
  if (field.mode === 'replace' && field.value.length > 0) return field.value;
  return undefined;
};

export const isSecretChanged = (field: SecretFieldValue): boolean =>
  toSecretPayload(field) !== undefined;
