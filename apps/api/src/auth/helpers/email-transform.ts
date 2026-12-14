import { isString, normalizeEmail } from '@statter/utils';

export const transformEmailInput = ({ value }: { value: unknown }): unknown =>
  isString(value) ? normalizeEmail(value) : value;
