import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../../monitor/monitor.service';

/**
 * Resolves a monitor referenced by `monitorId` in the request body and
 * verifies it belongs to the current workspace. The reference is optional
 * (a maintenance window can be workspace-wide), so the guard only acts when
 * a `monitorId` is present. When it is, an unknown monitor throws NotFound.
 */
@Injectable()
export class BodyMonitorExistsGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const monitorId = request.body?.['monitorId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!monitorId || typeof monitorId !== 'string' || !workspaceId) return true;

    const monitor = await this.monitorService.findByIdAndWorkspaceId(monitorId, workspaceId);
    if (!monitor) throw new NotFoundException('Monitor not found in workspace');

    request.monitor = monitor;
    return true;
  }
}
