// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { IntegrationAuthVariant, IntegrationConnectionStatus } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';
import { IntegrationCallbackErrorCode } from '../lib/integration-callback-error-code';
import { IntegrationStatePurpose } from '../lib/integration-state';

const PENDING = [IntegrationConnectionStatus.PENDING_SETUP];

const EXPECTED: Record<
  IntegrationStatePurpose,
  { statuses: IntegrationConnectionStatus[]; variant: IntegrationAuthVariant }
> = {
  manifest: { statuses: PENDING, variant: IntegrationAuthVariant.GITHUB_APP },
  install: {
    statuses: [IntegrationConnectionStatus.PENDING_SETUP, IntegrationConnectionStatus.NEEDS_REAUTH],
    variant: IntegrationAuthVariant.GITHUB_APP,
  },
  oauth: { statuses: PENDING, variant: IntegrationAuthVariant.OAUTH_APP },
  reauth: {
    statuses: [IntegrationConnectionStatus.ACTIVE, IntegrationConnectionStatus.NEEDS_REAUTH],
    variant: IntegrationAuthVariant.OAUTH_APP,
  },
};

@Injectable()
export class IntegrationConnectionPendingGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const connection = request.integrationConnection;
    if (!connection) return true;

    const expected = EXPECTED[request.integrationState?.purpose ?? 'install'];
    const matches =
      expected.statuses.includes(connection.status) &&
      connection.settings?.authVariant === expected.variant;
    if (!matches) throw new HttpException(IntegrationCallbackErrorCode.STATE_INVALID, 409);

    return true;
  }
}
