// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Controller, HttpCode, Logger, Post, RawBodyRequest, Req, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiExcludeController } from '@nestjs/swagger';
import { createHash } from 'crypto';
import {
  IncidentEventType,
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
} from '@statter/database';
import { RedisService } from '../../../core/modules/redis/redis.service';
import { RequestContext } from '../../../core/types/request-context.types';
import { IncidentEventService } from '../../../incident/incident-event.service';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { IntegrationWebhookConnectionGuard } from '../guards/integration-webhook-connection.guard';
import { IntegrationWebhookSignatureGuard } from '../guards/integration-webhook-signature.guard';
import { IntegrationWebhookThrottleGuard } from '../guards/integration-webhook-throttle.guard';
import {
  IIssueTrackerProvider,
  InboundIssueEvent,
  InboundWebhookRequest,
} from '../providers/issue-tracker-provider.interface';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';

const DELIVERY_ID_TTL_MS = 72 * 60 * 60 * 1000;

@ApiExcludeController()
@SkipThrottle() // limited per connection by IntegrationWebhookThrottleGuard instead
@Controller('integrations/webhooks/:provider/:connectionId')
@UseGuards(
  IntegrationWebhookThrottleGuard,
  IntegrationWebhookConnectionGuard,
  IntegrationWebhookSignatureGuard
)
export class IntegrationWebhookController {
  private readonly logger = new Logger(IntegrationWebhookController.name);

  constructor(
    private readonly registry: IssueTrackerRegistry,
    private readonly externalIssueService: IncidentExternalIssueService,
    private readonly incidentEventService: IncidentEventService,
    private readonly redisService: RedisService,
    private readonly connectionService: IntegrationConnectionService
  ) {}

  @Post()
  @HttpCode(200)
  async handle(
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Req() request: RawBodyRequest<RequestContext>
  ) {
    const isListening =
      connection.status === IntegrationConnectionStatus.ACTIVE ||
      connection.status === IntegrationConnectionStatus.NEEDS_REAUTH;
    if (!isListening) return { received: true };

    const provider = this.registry.get(connection.provider)!;
    const inbound = {
      headers: request.headers,
      query: request.query as Record<string, unknown>,
      rawBody: request.rawBody!,
      body: request.body,
    };

    const prefix = `integrations:webhook:${connection.id}`;
    const deliveryId = provider.webhook.getDeliveryId(inbound);
    const keys = [
      `${prefix}:body:${createHash('sha256').update(inbound.rawBody).digest('hex')}`,
      ...(deliveryId ? [`${prefix}:delivery:${deliveryId.slice(0, 128)}`] : []),
    ];

    const claimed: string[] = [];
    for (const key of keys) {
      if (!(await this.redisService.setIfAbsent(key, '1', DELIVERY_ID_TTL_MS))) {
        await Promise.all(claimed.map((done) => this.redisService.del(done)));
        return { received: true };
      }
      claimed.push(key);
    }

    try {
      await this.process(connection, provider, inbound);
    } catch (error) {
      await Promise.all(claimed.map((key) => this.redisService.del(key)));
      throw error;
    }

    return { received: true };
  }

  private async process(
    connection: IntegrationConnectionOrm,
    provider: IIssueTrackerProvider,
    inbound: InboundWebhookRequest
  ): Promise<void> {
    const event = provider.webhook.parse(inbound);
    if (!event) return;

    if (event.variant === 'installation_changed') {
      await this.applyInstallationChange(connection, event);
      return;
    }
    if (connection.status !== IntegrationConnectionStatus.ACTIVE) return;

    if (event.actorId && event.actorId === connection.settings?.botUserId) return;

    const links = await this.externalIssueService.findAllByConnectionIdAndExternalId(
      connection.id,
      connection.provider,
      event.externalId,
      connection.workspaceId
    );
    const newest = links[0];
    if (!newest) return;

    if (event.occurredAt && newest.lastSyncedAt && event.occurredAt < newest.lastSyncedAt) return;

    const syncedAt = event.occurredAt ?? new Date();
    const by = event.actorName ? ` by ${event.actorName}` : '';

    if (event.variant === 'issue_state_changed') {
      if (newest.externalState === event.state) return;

      for (const link of links) {
        await this.externalIssueService.updateById(link.id, {
          externalState: event.state,
          lastSyncedAt: syncedAt,
        });
      }
      await this.incidentEventService.record({
        incidentId: newest.incidentId,
        type: IncidentEventType.EXTERNAL_ISSUE_UPDATED,
        message: `${provider.displayName} issue ${newest.externalKey} ${event.state === 'closed' ? 'closed' : 'reopened'}${by}`,
        metadata: {
          provider: connection.provider,
          externalKey: newest.externalKey,
          externalUrl: newest.externalUrl,
          state: event.state,
        },
      });
    } else {
      for (const link of links) {
        await this.externalIssueService.updateById(link.id, {
          externalAssignee: event.assignee,
          lastSyncedAt: syncedAt,
        });
      }
      await this.incidentEventService.record({
        incidentId: newest.incidentId,
        type: IncidentEventType.EXTERNAL_ISSUE_UPDATED,
        message: event.assignee
          ? `${provider.displayName} issue ${newest.externalKey} assigned to ${event.assignee}${by}`
          : `${provider.displayName} issue ${newest.externalKey} unassigned${by}`,
        metadata: {
          provider: connection.provider,
          externalKey: newest.externalKey,
          externalUrl: newest.externalUrl,
          assignee: event.assignee,
        },
      });
    }

    this.logger.debug(`Inbound ${connection.provider} ${event.variant} for links=${links.length}`);
  }

  private async applyInstallationChange(
    connection: IntegrationConnectionOrm,
    event: Extract<InboundIssueEvent, { variant: 'installation_changed' }>
  ): Promise<void> {
    if (event.installationId !== connection.externalAccountId) return;

    if (event.action === 'unsuspended') {
      await this.connectionService.restoreFromNeedsReauth(connection.id);
      return;
    }

    await this.connectionService.markNeedsReauth(
      connection.id,
      event.action === 'deleted'
        ? 'The GitHub App was uninstalled — install it again or connect anew'
        : 'The GitHub App installation is suspended on GitHub'
    );
  }
}
