import { AxiosError } from 'axios';

const PASSWORD_CONFIRMATION_MESSAGE = 'Password confirmation failed';

/** 403 for a missing or wrong `currentPassword`. Not a 401: the session stays valid. */
export const isPasswordConfirmationError = (error: unknown): boolean =>
  error instanceof AxiosError &&
  error.response?.status === 403 &&
  (error.response.data as { message?: unknown } | undefined)?.message ===
    PASSWORD_CONFIRMATION_MESSAGE;

/** 422: the test email failed. Returns its code (`EAUTH`, `EHOSTBLOCKED`, …), else `null`. */
export const getTestFailureCode = (error: unknown): string | null => {
  if (!(error instanceof AxiosError) || error.response?.status !== 422) return null;
  const code = (error.response.data as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : 'UNKNOWN';
};

/** `force: true` saves despite a failed test, except when the host itself is blocked. */
export const canForceSave = (code: string): boolean => code !== 'EHOSTBLOCKED';
