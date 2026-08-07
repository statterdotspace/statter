import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { IncidentService } from '../incident.service';

/**
 * Resolves the incident identified by the `incidentId` route param and
 * verifies it belongs to the current monitor (set by MonitorExistsGuard).
 */
@Injectable()
export class IncidentExistsGuard implements CanActivate {
  constructor(private readonly incidentService: IncidentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const incidentId = request.params?.['incidentId'];
    const monitorId = request.monitor?.id;

    if (!incidentId || typeof incidentId !== 'string' || !monitorId) return true;

    const incident = await this.incidentService.findByIdAndMonitorId(incidentId, monitorId);
    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    request.incident = incident;
    return true;
  }
}
