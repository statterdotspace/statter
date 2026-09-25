import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MonitorService } from '../monitor.service';

@Injectable()
export class MonitorParentGuard implements CanActivate {
  constructor(private readonly monitorService: MonitorService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();
    const workspaceId = request.workspace?.id ?? request.workspaceId;
    const monitorId = request.monitor?.id ?? null;
    const parentId = request.body?.parentId ?? null;

    if (!workspaceId || (parentId === undefined || parentId === null)) {
      return true;
    }

    await this.monitorService.validateParentRelationship(workspaceId, monitorId, parentId);
    return true;
  }
}
