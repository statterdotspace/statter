import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MaintenanceWindowService } from '../maintenance-window.service';

@Injectable()
export class MaintenanceWindowExistsGuard implements CanActivate {
  constructor(private readonly service: MaintenanceWindowService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const id = request.params?.['id'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!id || typeof id !== 'string' || !workspaceId) return true;

    const window = await this.service.findByIdAndWorkspaceId(id, workspaceId);
    if (!window) {
      throw new NotFoundException('Maintenance window not found');
    }

    request.maintenanceWindow = window;
    return true;
  }
}
