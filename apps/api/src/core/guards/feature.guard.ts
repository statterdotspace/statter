import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isSelfHosted, LicenseFeature } from '@statter/utils';
import { FEATURE_LABELS } from '../../billing/constants/feature-min-plan.constant';
import { getSelfHostedTier } from '../../billing/helpers/get-effective-plan';
import { hasFeature } from '../../billing/helpers/has-feature';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { REQUIRED_FEATURE_METADATA_KEY } from '../decorators/requires-feature.decorator';
import { RequestContext } from '../types/request-context.types';

/**
 * Order matters: put it AFTER the workspace guards (header → exists → member). The
 * self-hosted branch only reads the instance edition and does not check membership, so on
 * its own it authorises nothing; the member/write guards before it do.
 */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const feature = this.reflector.getAllAndOverride<LicenseFeature | undefined>(
      REQUIRED_FEATURE_METADATA_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!feature) return true;

    const request = context.switchToHttp().getRequest<RequestContext>();
    if (!request.user) return true;

    if (isSelfHosted()) {
      if (hasFeature(getSelfHostedTier(), feature)) return true;
      throw new ForbiddenException(`${FEATURE_LABELS[feature]} requires an Enterprise license`);
    }

    if (!request.workspace) return true;
    if (hasFeature(getWorkspacePlan(request.workspace), feature)) return true;
    throw new ForbiddenException(`${FEATURE_LABELS[feature]} requires a plan upgrade`);
  }
}
