import { HttpException } from '@nestjs/common';

export type IntegrationCallbackErrorCode =
  | 'state_invalid'
  | 'forbidden'
  | 'invalid_code'
  | 'conversion_failed'
  | 'installation_not_owned'
  | 'installation_failed'
  | 'plan_limit'
  | 'oauth_exchange_failed'
  | 'oauth_identity_failed'
  | 'unauthorized'
  | 'failed';

export class IntegrationCallbackError extends HttpException {
  constructor(
    readonly code: IntegrationCallbackErrorCode,
    status: number
  ) {
    super(code, status);
  }
}
