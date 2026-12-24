import { AxiosError, type AxiosResponse } from 'axios';
import { canForceSave, getTestFailureCode, isPasswordConfirmationError } from './errors';

const failure = (status: number, data: unknown) =>
  new AxiosError('failed', undefined, undefined, undefined, {
    status,
    data,
  } as AxiosResponse);

describe('isPasswordConfirmationError', () => {
  it('matches only the 403 password confirmation failure', () => {
    expect(
      isPasswordConfirmationError(failure(403, { message: 'Password confirmation failed' }))
    ).toBe(true);
    expect(isPasswordConfirmationError(failure(403, { message: 'Forbidden' }))).toBe(false);
    expect(
      isPasswordConfirmationError(failure(401, { message: 'Password confirmation failed' }))
    ).toBe(false);
    expect(isPasswordConfirmationError(new Error('x'))).toBe(false);
  });
});

describe('getTestFailureCode', () => {
  it('reads the code of a 422', () => {
    expect(getTestFailureCode(failure(422, { code: 'EAUTH' }))).toBe('EAUTH');
  });

  it('falls back to UNKNOWN when a 422 has no code', () => {
    expect(getTestFailureCode(failure(422, {}))).toBe('UNKNOWN');
  });

  it('ignores other errors', () => {
    expect(getTestFailureCode(failure(400, { code: 'EAUTH' }))).toBeNull();
    expect(getTestFailureCode(new Error('x'))).toBeNull();
  });
});

describe('canForceSave', () => {
  it('refuses to override a blocked host only', () => {
    expect(canForceSave('EHOSTBLOCKED')).toBe(false);
    expect(canForceSave('EAUTH')).toBe(true);
  });
});
