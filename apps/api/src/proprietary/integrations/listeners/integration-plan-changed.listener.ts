// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { IntegrationConnectionStatus } from '@statter/database';
import {
  WORKSPACE_PLAN_CHANGED_EVENT,
  WorkspacePlanChangedEvent,
} from '../../../billing/events/workspace-plan-changed.event';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { IntegrationCapabilities } from '../../../billing/types';
import { getConnectionIdsAllowedByPlan } from '../lib/plan-allowance';
import { IntegrationConnectionService } from '../services/integration-connection.service';

export const PLAN_SUSPENDED_ERROR = 'Suspended: not included in the current plan';

@Injectable()
export class IntegrationPlanChangedListener {
  private readonly logger = new Logger(IntegrationPlanChangedListener.name);

  constructor(private readonly connectionService: IntegrationConnectionService) {}

  @OnEvent(WORKSPACE_PLAN_CHANGED_EVENT)
  async handlePlanChanged(event: WorkspacePlanChangedEvent): Promise<void> {
    await this.applyCapabilities(
      event.workspaceId,
      getIntegrationCapabilities(event.plan),
      PLAN_SUSPENDED_ERROR
    );
  }

  /** Reversible: nothing is deleted or rewritten besides status/lastError and the `suspendedFrom` marker. Idempotent. */
  async applyCapabilities(
    workspaceId: string,
    capabilities: IntegrationCapabilities,
    suspendedMessage: string
  ): Promise<void> {
    try {
      const connections = await this.connectionService.findAllByWorkspaceId(workspaceId);
      const allowed = getConnectionIdsAllowedByPlan(connections, capabilities);

      for (const connection of connections) {
        if (connection.status === IntegrationConnectionStatus.PENDING_SETUP) continue;
        const isAllowed = allowed.has(connection.id);

        if (!isAllowed && connection.status !== IntegrationConnectionStatus.SUSPENDED) {
          await this.connectionService.updateById(connection.id, {
            status: IntegrationConnectionStatus.SUSPENDED,
            settings: {
              ...connection.settings,
              suspendedFrom:
                connection.status === IntegrationConnectionStatus.NEEDS_REAUTH
                  ? 'needs_reauth'
                  : 'active',
            },
            lastError: suspendedMessage,
            lastErrorAt: new Date(),
          });
        } else if (isAllowed && connection.status === IntegrationConnectionStatus.SUSPENDED) {
          const { suspendedFrom, ...settings } = connection.settings ?? {};
          await this.connectionService.updateById(connection.id, {
            status:
              suspendedFrom === 'needs_reauth'
                ? IntegrationConnectionStatus.NEEDS_REAUTH
                : IntegrationConnectionStatus.ACTIVE,
            settings,
            lastError: null,
            lastErrorAt: null,
          });
        }
      }
    } catch (error) {
      this.logger.error(`Could not apply plan to integrations of workspace=${workspaceId}`, error);
    }
  }
}
