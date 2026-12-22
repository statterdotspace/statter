// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../../core/types/request-context.types';
import { limitMessage } from '../../../billing/helpers/entitlement-message';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { getWorkspacePlan } from '../../../workspace/helpers/workspace-entitlement';
import { IntegrationConnectionService } from '../services/integration-connection.service';

@Injectable()
export class IntegrationLimitGuard implements CanActivate {
  constructor(private readonly connectionService: IntegrationConnectionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const { maxConnections } = getIntegrationCapabilities(getWorkspacePlan(request.workspace));
    if (maxConnections === 0) return true;

    const count = await this.connectionService.countByWorkspaceId(request.workspace.id);
    if (count >= maxConnections) {
      const noun = `issue tracker connection${maxConnections === 1 ? '' : 's'}`;
      throw new ForbiddenException(
        limitMessage(`Your current plan allows up to ${maxConnections} ${noun}`, noun, maxConnections)
      );
    }

    return true;
  }
}
