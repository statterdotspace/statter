import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageIncidentService } from '../services/status-page-incident.service';

/** Resolves `:incidentId` within the already-resolved status page. */
@Injectable()
export class StatusPageIncidentExistsGuard implements CanActivate {
  constructor(private readonly incidentService: StatusPageIncidentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const incidentId = request.params?.['incidentId'];
    if (!incidentId || typeof incidentId !== 'string') return true;

    const incident = await this.incidentService.findByIdAndPageId(
      incidentId,
      request.statusPage.id
    );

    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    request.statusPageIncident = incident;
    return true;
  }
}
