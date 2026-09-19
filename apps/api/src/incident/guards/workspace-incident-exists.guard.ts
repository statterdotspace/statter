import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { IncidentService } from '../incident.service';

/**
 * Resolves the incident named by the `incidentId` route param inside the
 * current workspace. Used by the workspace-scoped incident actions, where the
 * monitor is not part of the path.
 */
@Injectable()
export class WorkspaceIncidentExistsGuard implements CanActivate {
  constructor(private readonly incidentService: IncidentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const incidentId = request.params?.['incidentId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!incidentId || typeof incidentId !== 'string' || !workspaceId) return true;

    const incident = await this.incidentService.findByIdAndWorkspaceId(incidentId, workspaceId);
    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    request.incident = incident;
    return true;
  }
}
