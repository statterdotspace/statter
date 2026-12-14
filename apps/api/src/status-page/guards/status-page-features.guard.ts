import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { StatusPageVisibility } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageCapabilities } from '../../billing/types';
import { STATUS_PAGE_CAPABILITY_LABELS } from '../../billing/constants/status-page-capabilities.constant';
import {
  requiresLicenseMessage,
  restrictionMessage,
} from '../../billing/helpers/entitlement-message';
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

// Arrays here (e.g. `ipAllowlist`) are sets: the same entries in another order are not a change.
const normalize = (value: unknown): string =>
  JSON.stringify(Array.isArray(value) ? [...value].map(String).sort() : value);

const sameValue = (a: unknown, b: unknown): boolean => normalize(a) === normalize(b);

/**
 * Rejects writes that would enable a status page feature the workspace's plan
 * does not include. Clearing a gated field is always allowed, so a workspace
 * that downgrades can still tidy up settings it can no longer use. On update,
 * re-sending a value the page already has (a full edit form) is not enabling
 * anything and is allowed too.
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
    // `StatusPageExistsGuard` has run before this on update; absent on create.
    const existing = request.statusPage as unknown as Record<string, unknown> | undefined;
    const unchanged = (field: string): boolean =>
      existing !== undefined && sameValue(existing[field], body[field]);

    const deny = (capability: keyof StatusPageCapabilities): never => {
      const label = STATUS_PAGE_CAPABILITY_LABELS[capability];
      throw new ForbiddenException(
        requiresLicenseMessage(`Your current plan does not include ${label}`, label)
      );
    };

    for (const { field, capability } of GATED_FIELDS) {
      if (body[field] === undefined || body[field] === null) continue;
      if (capabilities[capability]) continue;
      if (unchanged(field)) continue;

      deny(capability);
    }

    const visibility = body['visibility'];
    const visibilityUnchanged = unchanged('visibility');

    if (
      visibility === StatusPageVisibility.PASSWORD &&
      !capabilities.passwordProtection &&
      !visibilityUnchanged
    ) {
      deny('passwordProtection');
    }

    if (
      visibility === StatusPageVisibility.IP_RESTRICTED &&
      !capabilities.ipRestriction &&
      !visibilityUnchanged
    ) {
      deny('ipRestriction');
    }

    if (body['themeToggleEnabled'] === true && !capabilities.themeToggle && !unchanged('themeToggleEnabled')) {
      deny('themeToggle');
    }

    const historyDays = body['historyDays'];
    if (isNumber(historyDays) && historyDays > capabilities.maxHistoryDays && !unchanged('historyDays')) {
      throw new ForbiddenException(
        restrictionMessage(
          `Your current plan shows up to ${capabilities.maxHistoryDays} days of history`,
          `shows up to ${capabilities.maxHistoryDays} days of history`
        )
      );
    }

    return true;
  }
}
