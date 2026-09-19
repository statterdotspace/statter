import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { StatusPageService } from '../services/status-page.service';

/**
 * Enforces the plan's status page allowance. Free plans get `maxPages: 0`, so
 * this is also what keeps the feature behind Premium.
 */
@Injectable()
export class StatusPageLimitGuard implements CanActivate {
  constructor(private readonly statusPageService: StatusPageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const { maxPages } = getStatusPageCapabilities(getWorkspacePlan(request.workspace));

    if (maxPages === 0) {
      throw new ForbiddenException('Status pages are available from the Premium plan');
    }

    const count = await this.statusPageService.countByWorkspaceId(request.workspace.id);

    if (count >= maxPages) {
      throw new ForbiddenException(
        `Your current plan allows up to ${maxPages} status page${maxPages === 1 ? '' : 's'}`
      );
    }

    return true;
  }
}
