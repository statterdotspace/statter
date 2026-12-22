import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { MonitorRegion } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import {
  requiresLicenseMessage,
  restrictionMessage,
} from '../../billing/helpers/entitlement-message';
import { getMultiRegionCapabilities } from '../../billing/helpers/get-multi-region-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';

/**
 * Keeps multi-region monitoring behind the Business plan. Only fires when the
 * write actually names more regions than the plan allows — a single-region
 * monitor is untouched on every plan. On update, a set that does not grow the
 * monitor's current regions (equal or a subset) is always allowed, so a full edit
 * form can be saved after a downgrade without first trimming regions.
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

    const requestedRegions = new Set(body.regions);
    const requested = requestedRegions.size;
    const { maxRegions } = getMultiRegionCapabilities(getWorkspacePlan(request.workspace));

    if (requested <= maxRegions) return true;

    // `MonitorExistsGuard` runs earlier on update and has set `request.monitor`.
    if (request.monitor) {
      const current = new Set(request.monitor.regions ?? []);
      if ([...requestedRegions].every((region) => current.has(region))) return true;
    }

    throw new ForbiddenException(
      maxRegions <= 1
        ? requiresLicenseMessage(
            'Multi-region monitoring is available from the Business plan',
            'multi-region monitoring'
          )
        : restrictionMessage(
            `Your current plan allows up to ${maxRegions} regions per monitor`,
            `allows up to ${maxRegions} regions per monitor`
          )
    );
  }
}
