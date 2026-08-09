import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { PLAN_LIMITS } from '../../billing/constants/limits.constants';

@Injectable()
export class MonitorIntervalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const intervalSeconds = request.body?.intervalSeconds;

    if (intervalSeconds === undefined || intervalSeconds === null) return true;

    const minIntervalSeconds = PLAN_LIMITS[request.workspace.plan].minIntervalSeconds;

    if (intervalSeconds < minIntervalSeconds) {
      throw new ForbiddenException(
        `Your current plan requires a minimum check interval of ${minIntervalSeconds} seconds`
      );
    }

    return true;
  }
}
