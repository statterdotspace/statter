import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { MonitorType } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { requiresLicenseMessage } from '../../billing/helpers/entitlement-message';
import { getHeartbeatCapabilities } from '../../billing/helpers/get-heartbeat-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';

/**
 * Keeps heartbeat monitors behind the Premium plan. Only fires when the write
 * actually concerns a heartbeat — the resulting type is heartbeat (create, or
 * an update that sets the type) — so every other monitor is untouched. An update of
 * a monitor that already is a heartbeat is allowed regardless of the plan.
 */
@Injectable()
export class MonitorHeartbeatPlanGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const body = (request.body ?? {}) as { type?: MonitorType };
    const effectiveType = body.type ?? request.monitor?.type;

    if (effectiveType !== MonitorType.HEARTBEAT) return true;

    // Editing a monitor that already is a heartbeat is not enabling the feature.
    if (request.monitor?.type === MonitorType.HEARTBEAT) return true;

    if (!getHeartbeatCapabilities(getWorkspacePlan(request.workspace)).enabled) {
      throw new ForbiddenException(
        requiresLicenseMessage(
          'Heartbeat monitoring is available from the Premium plan',
          'heartbeat monitoring'
        )
      );
    }

    return true;
  }
}
