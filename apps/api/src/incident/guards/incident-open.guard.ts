import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { IncidentStatus } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Only an open incident can be acknowledged, assigned or resolved. A resolved
 * one is history — reopening it would rewrite a timeline someone may already
 * have quoted in a post-mortem.
 */
@Injectable()
export class IncidentOpenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    // The guard that resolves the incident hasn't run (or found nothing) yet.
    if (!request.incident) return true;

    if (request.incident.status !== IncidentStatus.OPEN) {
      throw new ConflictException('Incident is already resolved');
    }

    return true;
  }
}
