import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestContext } from '../../core/types/request-context.types';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { STATUS_PAGE_CAPABILITY_LABELS } from '../../billing/constants/status-page-capabilities.constant';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';
import { WorkspaceService } from '../../workspace/workspace.service';
import { STATUS_PAGE_CAPABILITY_METADATA_KEY } from '../constants/metadata.constants';
import { BooleanStatusPageCapability } from '../decorators/requires-status-page-capability.decorator';

/**
 * The public counterpart of `StatusPageCapabilityGuard`. Public routes have no
 * authenticated workspace, so the plan is resolved from the page's owning
 * workspace. A missing capability is reported as `404`, not `403`: the public
 * page must not reveal that a feature merely needs a higher plan.
 */
@Injectable()
export class PublicStatusPageCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workspaceService: WorkspaceService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<BooleanStatusPageCapability>(
      STATUS_PAGE_CAPABILITY_METADATA_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!capability) return true;

    const request = context.switchToHttp().getRequest<RequestContext>();
    if (!request.statusPage) return true;

    const workspace = await this.workspaceService.findById(request.statusPage.workspaceId);
    const capabilities = getStatusPageCapabilities(getEffectivePlan(workspace?.subscription));

    if (capabilities[capability]) return true;

    throw new NotFoundException(
      `${STATUS_PAGE_CAPABILITY_LABELS[capability]} is not available for this status page`
    );
  }
}
