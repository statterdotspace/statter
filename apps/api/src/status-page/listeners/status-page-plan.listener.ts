import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  StatusPageDomainStatus,
  StatusPageLayout,
  StatusPageOrm,
  StatusPageVisibility,
} from '@statter/database';
import {
  WORKSPACE_PLAN_CHANGED_EVENT,
  WorkspacePlanChangedEvent,
} from '../../billing/events/workspace-plan-changed.event';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { StatusPageService } from '../services/status-page.service';

/**
 * Brings existing status pages back within their plan's entitlements after a
 * downgrade.
 *
 * Settings are cleared rather than silently ignored: leaving a custom domain on
 * a page that no longer serves one would be misleading, and a page whose plan
 * no longer allows status pages at all is unpublished rather than deleted, so
 * the content survives an upgrade back.
 */
@Injectable()
export class StatusPagePlanListener {
  private readonly logger = new Logger(StatusPagePlanListener.name);

  constructor(private readonly statusPageService: StatusPageService) {}

  @OnEvent(WORKSPACE_PLAN_CHANGED_EVENT)
  async handlePlanChanged(event: WorkspacePlanChangedEvent): Promise<void> {
    const capabilities = getStatusPageCapabilities(event.plan);
    const pages = await this.statusPageService.findAllByWorkspaceId(event.workspaceId);

    if (!pages.length) return;

    for (const [index, page] of pages.entries()) {
      // Pages beyond the new allowance stay in the database but stop serving.
      const overAllowance = index >= capabilities.maxPages;
      const patch = this.buildClampPatch(page, capabilities, overAllowance);

      if (Object.keys(patch).length === 0) continue;

      await this.statusPageService.updateById(page.id, patch);
    }

    this.logger.log(
      `Re-applied status page entitlements for workspace=${event.workspaceId} plan=${event.plan}`
    );
  }

  private buildClampPatch(
    page: StatusPageOrm,
    capabilities: ReturnType<typeof getStatusPageCapabilities>,
    overAllowance: boolean
  ): Partial<StatusPageOrm> {
    const patch: Partial<StatusPageOrm> = {};

    if (overAllowance && page.isPublished) {
      patch.isPublished = false;
    }

    if (!capabilities.customDomain && page.customDomain) {
      patch.customDomain = null;
      patch.domainStatus = StatusPageDomainStatus.NONE;
      patch.domainVerificationToken = null;
      patch.domainVerifiedAt = null;
      patch.domainError = null;
    }

    if (!capabilities.customLogo && (page.logoUrl || page.faviconUrl)) {
      patch.logoUrl = null;
      patch.faviconUrl = null;
    }

    if (!capabilities.customColors && (page.brandColor || page.accentColor)) {
      patch.brandColor = null;
      patch.accentColor = null;
    }

    if (!capabilities.customCss && page.customCss) {
      patch.customCss = null;
    }

    if (!capabilities.hideBranding && page.hideBranding) {
      patch.hideBranding = false;
    }

    if (!capabilities.layoutPresets && page.layout !== StatusPageLayout.SIMPLE) {
      patch.layout = StatusPageLayout.SIMPLE;
    }

    if (!capabilities.themeToggle && page.themeToggleEnabled) {
      patch.themeToggleEnabled = false;
    }

    // A page that can no longer be password- or IP-gated becomes public rather
    // than staying locked behind a control the workspace cannot manage.
    const losesPassword =
      page.visibility === StatusPageVisibility.PASSWORD && !capabilities.passwordProtection;
    const losesIpRestriction =
      page.visibility === StatusPageVisibility.IP_RESTRICTED && !capabilities.ipRestriction;

    if (losesPassword || losesIpRestriction) {
      patch.visibility = StatusPageVisibility.PUBLIC;
      patch.passwordHash = null;
      patch.ipAllowlist = null;
    }

    if (page.historyDays > capabilities.maxHistoryDays && capabilities.maxHistoryDays > 0) {
      patch.historyDays = capabilities.maxHistoryDays;
    }

    return patch;
  }
}
