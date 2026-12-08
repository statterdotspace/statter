import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { isString } from '@statter/utils';
import { RequestContext } from '../../core/types/request-context.types';
import { HeartbeatService } from '../heartbeat.service';

/**
 * API-key ping path: resolves `:monitorId` to a heartbeat monitor inside the
 * key's workspace and attaches it as `request.monitor`. Runs after
 * {@link ApiKeyAuthGuard}, which sets `request.workspace`; with no workspace
 * resolved yet there is nothing to look up, so it defers.
 */
@Injectable()
export class HeartbeatMonitorGuard implements CanActivate {
  constructor(private readonly heartbeatService: HeartbeatService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.workspace) return true;

    const monitorId = request.params?.monitorId;
    if (!monitorId || !isString(monitorId))
      throw new NotFoundException('Heartbeat monitor not found');

    const monitor = await this.heartbeatService.findHeartbeatByIdAndWorkspaceId(
      monitorId,
      request.workspace.id
    );
    if (!monitor) throw new NotFoundException('Heartbeat monitor not found');

    request.monitor = monitor;
    return true;
  }
}
