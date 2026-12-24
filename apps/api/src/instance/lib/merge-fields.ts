import type { SecretState } from '../../core/modules/instance-settings/instance-settings.types';

/** Write-only secret: absent keeps, a string replaces, `null` clears. */
export const mergeSecret = (patch: string | null | undefined, current: string): string =>
  patch === undefined ? current : (patch ?? '');

/** Same rule for a clearable plain field. */
export const mergeNullable = (patch: string | null | undefined, current: string): string =>
  patch === undefined ? current : (patch ?? '');

export const secretStateAfter = (
  patch: string | null | undefined,
  current: SecretState
): SecretState => {
  if (patch === undefined) return current;
  return patch === null ? 'unset' : 'set';
};
