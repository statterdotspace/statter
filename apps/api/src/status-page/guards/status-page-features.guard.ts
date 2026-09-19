import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { StatusPageVisibility } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageCapabilities } from '../../billing/types';
import { STATUS_PAGE_CAPABILITY_LABELS } from '../../billing/constants/status-page-capabilities.constant';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { isNumber } from 'class-validator';

/** Body fields that require a boolean capability before they may be set. */
const GATED_FIELDS: Array<{ field: string; capability: keyof StatusPageCapabilities }> = [
  { field: 'customDomain', capability: 'customDomain' },
  { field: 'logoUrl', capability: 'customLogo' },
  { field: 'faviconUrl', capability: 'customLogo' },
  { field: 'brandColor', capability: 'customColors' },
  { field: 'accentColor', capability: 'customColors' },
  { field: 'customCss', capability: 'customCss' },
  { field: 'hideBranding', capability: 'hideBranding' },
  { field: 'layout', capability: 'layoutPresets' },
  { field: 'ipAllowlist', capability: 'ipRestriction' },
];

/**
 * Rejects writes that would enable a status page feature the workspace's plan
 * does not include. Clearing a gated field is always allowed, so a workspace
 * that downgrades can still tidy up settings it can no longer use.
 */
@Injectable()
export class StatusPageFeaturesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const body = request.body as Record<string, unknown> | undefined;
    if (!body) return true;

    const capabilities = getStatusPageCapabilities(getWorkspacePlan(request.workspace));

    for (const { field, capability } of GATED_FIELDS) {
      if (body[field] === undefined || body[field] === null) continue;
      if (capabilities[capability]) continue;

      throw new ForbiddenException(
        `Your current plan does not include ${STATUS_PAGE_CAPABILITY_LABELS[capability]}`
      );
    }

    const visibility = body['visibility'];

    if (visibility === StatusPageVisibility.PASSWORD && !capabilities.passwordProtection) {
      throw new ForbiddenException(
        `Your current plan does not include ${STATUS_PAGE_CAPABILITY_LABELS.passwordProtection}`
      );
    }

    if (visibility === StatusPageVisibility.IP_RESTRICTED && !capabilities.ipRestriction) {
      throw new ForbiddenException(
        `Your current plan does not include ${STATUS_PAGE_CAPABILITY_LABELS.ipRestriction}`
      );
    }

    if (body['themeToggleEnabled'] === true && !capabilities.themeToggle) {
      throw new ForbiddenException(
        `Your current plan does not include ${STATUS_PAGE_CAPABILITY_LABELS.themeToggle}`
      );
    }

    const historyDays = body['historyDays'];
    if (isNumber(historyDays) && historyDays > capabilities.maxHistoryDays) {
      throw new ForbiddenException(
        `Your current plan shows up to ${capabilities.maxHistoryDays} days of history`
      );
    }

    return true;
  }
}
