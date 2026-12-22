import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestContext } from '../../core/types/request-context.types';
import { requiresLicenseMessage } from '../../billing/helpers/entitlement-message';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { STATUS_PAGE_CAPABILITY_LABELS } from '../../billing/constants/status-page-capabilities.constant';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { STATUS_PAGE_CAPABILITY_METADATA_KEY } from '../constants/metadata.constants';
import { BooleanStatusPageCapability } from '../decorators/requires-status-page-capability.decorator';

/**
 * Rejects a dashboard route whose `@RequiresStatusPageCapability` the current
 * workspace's plan does not include. Reads the plan from `request.workspace`,
 * which `WorkspaceExistsGuard` has already resolved with its subscription.
 */
@Injectable()
export class StatusPageCapabilityGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const capability = this.reflector.getAllAndOverride<BooleanStatusPageCapability>(
      STATUS_PAGE_CAPABILITY_METADATA_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!capability) return true;

    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const capabilities = getStatusPageCapabilities(getWorkspacePlan(request.workspace));
    if (capabilities[capability]) return true;

    const label = STATUS_PAGE_CAPABILITY_LABELS[capability];
    throw new ForbiddenException(
      requiresLicenseMessage(`Your current plan does not include ${label}`, label)
    );
  }
}
