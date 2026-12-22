import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { restrictionMessage } from '../../billing/helpers/entitlement-message';
import { RequestContext } from '../../core/types/request-context.types';
import { getWorkspaceLimits } from '../../workspace/helpers/workspace-entitlement';

@Injectable()
export class MonitorIntervalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const intervalSeconds = request.body?.intervalSeconds;

    if (intervalSeconds === undefined || intervalSeconds === null) return true;

    // On update `MonitorExistsGuard` has set `request.monitor`: re-sending the value the
    // monitor already has (e.g. a full edit form after a license/plan downgrade) is not
    // a new request for a faster interval.
    if (request.monitor && intervalSeconds === request.monitor.intervalSeconds) return true;

    const minIntervalSeconds = getWorkspaceLimits(request.workspace).minIntervalSeconds;

    if (intervalSeconds < minIntervalSeconds) {
      throw new ForbiddenException(
        restrictionMessage(
          `Your current plan requires a minimum check interval of ${minIntervalSeconds} seconds`,
          `requires a minimum check interval of ${minIntervalSeconds} seconds`
        )
      );
    }

    return true;
  }
}
