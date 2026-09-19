import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * An incident is acknowledged once. A second acknowledgement would move the
 * timestamp and misreport how quickly someone actually responded.
 */
@Injectable()
export class IncidentNotAcknowledgedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.incident) return true;

    if (request.incident.acknowledgedAt) {
      throw new ConflictException('Incident has already been acknowledged');
    }

    return true;
  }
}
