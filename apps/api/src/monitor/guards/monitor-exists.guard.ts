import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../monitor.service';
import { isString } from '@statter/utils';

@Injectable()
export class MonitorExistsGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) {
      return true;
    }

    const monitorId = request.params?.['monitorId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!monitorId || !isString(monitorId) || !workspaceId) {
      return true;
    }

    const monitor = await this.monitorService.findByIdAndWorkspaceId(monitorId, workspaceId);

    if (!monitor) {
      throw new NotFoundException('Monitor not found');
    }

    request.monitor = monitor;
    return true;
  }
}
