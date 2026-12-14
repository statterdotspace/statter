import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { limitMessage } from '../../billing/helpers/entitlement-message';
import { RequestContext } from '../../core/types/request-context.types';
import { getWorkspaceLimits } from '../../workspace/helpers/workspace-entitlement';
import { MonitorService } from '../monitor.service';

@Injectable()
export class MonitorLimitGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const monitorCount = await this.monitorService.countByWorkspaceId(request.workspace.id);

    const { maxMonitors } = getWorkspaceLimits(request.workspace);

    if (monitorCount >= maxMonitors) {
      throw new ForbiddenException(
        limitMessage('Monitor limit reached for your current plan', 'monitors', maxMonitors)
      );
    }

    return true;
  }
}
