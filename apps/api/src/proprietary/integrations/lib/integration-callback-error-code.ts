// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
export const IntegrationCallbackErrorCode = {
  STATE_INVALID: 'state_invalid',
  FORBIDDEN: 'forbidden',
  INVALID_CODE: 'invalid_code',
  CONVERSION_FAILED: 'conversion_failed',
  INSTALLATION_NOT_OWNED: 'installation_not_owned',
  INSTALLATION_FAILED: 'installation_failed',
  PLAN_LIMIT: 'plan_limit',
  OAUTH_EXCHANGE_FAILED: 'oauth_exchange_failed',
  OAUTH_IDENTITY_FAILED: 'oauth_identity_failed',
  UNAUTHORIZED: 'unauthorized',
  FAILED: 'failed',
} as const;

export type IntegrationCallbackErrorCode =
  (typeof IntegrationCallbackErrorCode)[keyof typeof IntegrationCallbackErrorCode];

const KNOWN_CODES: readonly string[] = Object.values(IntegrationCallbackErrorCode);

export const isIntegrationCallbackErrorCode = (
  value: unknown
): value is IntegrationCallbackErrorCode =>
  typeof value === 'string' && KNOWN_CODES.includes(value);
