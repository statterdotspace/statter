import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Enforces per-member monitor scope on single-monitor routes. Reads the
 * accessible id list populated by ProjectScopeGuard; when the user is
 * restricted and the requested monitor is not in their scope, it is hidden
 * (NotFound) rather than reported as forbidden.
 */
@Injectable()
export class MonitorScopeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const accessible = request.accessibleMonitorIds;
    // null/undefined = unrestricted.
    if (!accessible) return true;

    const monitorId = request.params?.['monitorId'];
    if (!monitorId || typeof monitorId !== 'string') return true;

    if (!accessible.includes(monitorId)) {
      throw new NotFoundException('Monitor not found');
    }

    return true;
  }
}
