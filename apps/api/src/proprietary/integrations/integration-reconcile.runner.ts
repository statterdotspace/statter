// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { parseKeyring } from '@statter/utils';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  IncidentEventType,
  IncidentExternalIssueOrm,
  IntegrationConnectionStatus,
} from '@statter/database';
import { IncidentEventService } from '../../incident/incident-event.service';
import { IssueTrackerRegistry } from './issue-tracker.registry';
import { describeDeliveryError, getErrorStatus } from './lib/delivery-retry';
import { buildProviderContext } from './lib/integration-context';
import { IncidentExternalIssueService } from './services/incident-external-issue.service';
import { IntegrationConnectionService } from './services/integration-connection.service';

const RECONCILE_BATCH_SIZE = 100;
const RECONCILE_STALE_AFTER_MS = 10 * 60 * 1000;

@Injectable()
export class IntegrationReconcileRunner {
  private readonly logger = new Logger(IntegrationReconcileRunner.name);
  private isRunning = false;

  constructor(
    private readonly externalIssueService: IncidentExternalIssueService,
    private readonly connectionService: IntegrationConnectionService,
    private readonly incidentEventService: IncidentEventService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'integration-reconcile' })
  async handleTick(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const links = await this.externalIssueService.findDueForReconcile(
        new Date(Date.now() - RECONCILE_STALE_AFTER_MS),
        RECONCILE_BATCH_SIZE
      );

      const byConnection = new Map<string, IncidentExternalIssueOrm[]>();
      for (const link of links) {
        if (!link.connectionId) continue;
        const group = byConnection.get(link.connectionId) ?? [];
        group.push(link);
        byConnection.set(link.connectionId, group);
      }

      for (const group of byConnection.values()) {
        await this.reconcileConnection(group).catch((error) =>
          this.logger.error(`Reconcile failed for connection=${group[0].connectionId}`, error)
        );
      }
    } finally {
      this.isRunning = false;
    }
  }

  private async reconcileConnection(links: IncidentExternalIssueOrm[]): Promise<void> {
    const { connectionId, workspaceId } = links[0];
    const connection = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connectionId,
      workspaceId
    );

    const provider = connection ? this.registry.get(connection.provider) : null;
    if (!connection || !provider || connection.status !== IntegrationConnectionStatus.ACTIVE) {
      return;
    }

    const context = buildProviderContext(
      connection,
      parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
    );

    for (const link of links) {
      try {
        const issue = await provider.getIssueState(context, link);
        await this.externalIssueService.updateById(link.id, {
          externalState: issue.state,
          externalAssignee: issue.assignee,
          lastSyncedAt: new Date(),
        });

        if (issue.state !== link.externalState) {
          await this.incidentEventService.record({
            incidentId: link.incidentId,
            type: IncidentEventType.EXTERNAL_ISSUE_UPDATED,
            message: `${provider.displayName} issue ${link.externalKey} ${issue.state === 'closed' ? 'closed' : 'reopened'}`,
            metadata: {
              provider: connection.provider,
              externalKey: link.externalKey,
              externalUrl: link.externalUrl,
              state: issue.state,
              reconciled: true,
            },
          });
        }
      } catch (error) {
        const message = describeDeliveryError(error);
        if (getErrorStatus(error) === HttpStatus.UNAUTHORIZED) {
          await this.connectionService.markNeedsReauth(
            connection.id,
            'The tracker rejected the credentials — reconnect to resume deliveries'
          );
          return;
        }
        this.logger.warn(`Could not refresh link=${link.id}: ${message}`);
        await this.externalIssueService.updateById(link.id, { lastSyncedAt: new Date() });
      }
    }
  }
}
