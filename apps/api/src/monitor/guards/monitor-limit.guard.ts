import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../monitor.service';

@Injectable()
export class MonitorLimitGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const monitorCount = await this.monitorService.countByWorkspaceId(request.workspace.id);

    if (monitorCount >= request.workspace.maxMonitors) {
      throw new ForbiddenException('Monitor limit reached for your current plan');
    }

    return true;
  }
}
