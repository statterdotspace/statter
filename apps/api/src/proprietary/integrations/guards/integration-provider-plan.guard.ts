// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@statter/database';
import { RequestContext } from '../../../core/types/request-context.types';
import { requiresLicenseMessage } from '../../../billing/helpers/entitlement-message';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { getWorkspacePlan } from '../../../workspace/helpers/workspace-entitlement';
import { isCloudBaseUrl } from '../lib/integration-hosts';

@Injectable()
export class IntegrationProviderPlanGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const provider = request.params?.['provider'] as IntegrationProvider | undefined;
    if (!provider) return true;

    const capabilities = getIntegrationCapabilities(getWorkspacePlan(request.workspace));
    if (capabilities.maxConnections === 0) {
      throw new ForbiddenException(
        requiresLicenseMessage(
          'Issue tracker integrations are available from the Premium plan',
          'issue tracker integrations'
        )
      );
    }

    const baseUrl = request.body?.['baseUrl'];
    const normalized = typeof baseUrl === 'string' && baseUrl ? baseUrl : null;
    if (!capabilities.selfHosted && !isCloudBaseUrl(provider, normalized)) {
      throw new ForbiddenException(
        requiresLicenseMessage(
          'Self-managed instances are available from the Business plan',
          'self-managed instances'
        )
      );
    }

    return true;
  }
}
