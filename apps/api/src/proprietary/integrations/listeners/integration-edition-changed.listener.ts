// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { isSelfHosted } from '@statter/utils';
import { getSelfHostedTier } from '../../../billing/helpers/get-effective-plan';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import {
  EDITION_TIER_CHANGED_EVENT,
  EditionTierChangedEvent,
} from '../../../license/events/edition-tier-changed.event';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationPlanChangedListener } from './integration-plan-changed.listener';

export const EDITION_SUSPENDED_ERROR = 'Suspended: an Enterprise license is required';

/**
 * Self-hosted counterpart of `IntegrationPlanChangedListener`: when the license
 * tier changes (or once after start), suspends the connections the current
 * tier does not cover and resumes them once a license is active again. Billing
 * is not wired in self-hosted, so `WORKSPACE_PLAN_CHANGED_EVENT` never fires.
 *
 * Only integrations are touched. Incident alerts, notification channels and
 * escalation/on-call keep working without a license on purpose: losing a license
 * must never silently stop alerting.
 */
@Injectable()
export class IntegrationEditionChangedListener {
  private readonly logger = new Logger(IntegrationEditionChangedListener.name);

  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly planListener: IntegrationPlanChangedListener
  ) {}

  @OnEvent(EDITION_TIER_CHANGED_EVENT)
  async handleEditionTierChanged(_event: EditionTierChangedEvent): Promise<void> {
    if (!isSelfHosted()) return;

    try {
      const capabilities = getIntegrationCapabilities(getSelfHostedTier());
      const workspaceIds = await this.connectionService.findWorkspaceIdsWithConnections();
      for (const workspaceId of workspaceIds) {
        await this.planListener.applyCapabilities(workspaceId, capabilities, EDITION_SUSPENDED_ERROR);
      }
    } catch (error) {
      this.logger.error('Could not apply the license tier to integrations', error);
    }
  }
}
