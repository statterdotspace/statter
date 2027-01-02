import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { MonitorRegion } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { getMultiRegionCapabilities } from '../../billing/helpers/get-multi-region-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';

/**
 * Keeps multi-region monitoring behind the Business plan. Only fires when the
 * write actually names more regions than the plan allows — a single-region
 * monitor is untouched on every plan.
 */
@Injectable()
export class MonitorRegionPlanGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const body = (request.body ?? {}) as { regions?: MonitorRegion[] };
    // An update that leaves `regions` alone keeps whatever the monitor has.
    if (!Array.isArray(body.regions)) return true;

    const requested = new Set(body.regions).size;
    const { maxRegions } = getMultiRegionCapabilities(getWorkspacePlan(request.workspace));

    if (requested > maxRegions) {
      throw new ForbiddenException(
        maxRegions <= 1
          ? 'Multi-region monitoring is available from the Business plan'
          : `Your current plan allows up to ${maxRegions} regions per monitor`
      );
    }

    return true;
  }
}
