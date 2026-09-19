import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../../monitor/monitor.service';

/**
 * Validates `monitorId` in the body so a component can never be wired to a
 * monitor from another workspace.
 */
@Injectable()
export class BodyMonitorBelongsToWorkspaceGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    if (!workspaceId) return true;

    const monitorId = request.body?.monitorId;
    if (!monitorId || typeof monitorId !== 'string') return true;

    const monitor = await this.monitorService.findByIdAndWorkspaceId(monitorId, workspaceId);
    if (!monitor) {
      throw new NotFoundException('Monitor not found');
    }

    return true;
  }
}
