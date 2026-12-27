// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  IncidentEventType,
  IncidentExternalIssueOrigin,
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  IntegrationDeliveryVariant,
  IntegrationDeliveryOrm,
  IntegrationDeliveryPayload,
  IntegrationDeliveryStatus,
  IntegrationTargetOrm,
} from '@statter/database';
import { parseKeyring, SecretKeyring } from '@statter/utils';
import { IncidentEventService } from '../../incident/incident-event.service';
import { IssueTrackerRegistry } from './issue-tracker.registry';
import { createDedupeKey } from './lib/build-deliveries';
import {
  classifyDeliveryFailure,
  describeDeliveryError,
  getErrorStatus,
  isWithinMaxAge,
  WAIT_FOR_CREATE_DELAY_MS,
} from './lib/delivery-retry';
import { buildProviderContext } from './lib/integration-context';
import { runWithConcurrency } from './lib/run-with-concurrency';
import {
  IIssueTrackerProvider,
  ProviderContext,
} from './providers/issue-tracker-provider.interface';
import { IncidentExternalIssueService } from './services/incident-external-issue.service';
import { IntegrationConnectionService } from './services/integration-connection.service';
import { IntegrationDeliveryService } from './services/integration-delivery.service';
import { IntegrationTargetService } from '../../notifications/services/integration-target.service';

const CLAIM_BATCH_SIZE = 50;
const CLAIM_PER_CONNECTION = 5;
const CONNECTION_CONCURRENCY = 5;
const CLAIM_LOCK_SECONDS = 300;
const TICK_DEADLINE_MS = 200_000;
export const AUTO_CREATE_CAP_PER_HOUR = 10;
const HOUR_MS = 60 * 60_000;

type DeliveryOutcome =
  | { status: 'done'; externalRef: string | null }
  | { status: 'wait'; retryAt: Date }
  | { status: 'dead'; reason: string; timelineMessage?: string };

const done = (externalRef: string | null): DeliveryOutcome => ({ status: 'done', externalRef });
const dead = (reason: string, timelineMessage?: string): DeliveryOutcome => ({
  status: 'dead',
  reason,
  timelineMessage,
});

@Injectable()
export class IntegrationDeliveryRunner {
  private readonly logger = new Logger(IntegrationDeliveryRunner.name);
  private isRunning = false;

  constructor(
    private readonly deliveryService: IntegrationDeliveryService,
    private readonly connectionService: IntegrationConnectionService,
    private readonly targetService: IntegrationTargetService,
    private readonly externalIssueService: IncidentExternalIssueService,
    private readonly incidentEventService: IncidentEventService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS, { name: 'integration-deliveries' })
  async handleTick(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));

      const claimed = await this.deliveryService.claimDue(
        CLAIM_BATCH_SIZE,
        CLAIM_LOCK_SECONDS,
        CLAIM_PER_CONNECTION
      );
      if (claimed.length === 0) return;

      const deadline = Date.now() + TICK_DEADLINE_MS;
      const byConnection = new Map<string, IntegrationDeliveryOrm[]>();
      for (const delivery of claimed) {
        const group = byConnection.get(delivery.connectionId) ?? [];
        group.push(delivery);
        byConnection.set(delivery.connectionId, group);
      }

      await runWithConcurrency([...byConnection.values()], CONNECTION_CONCURRENCY, (group) =>
        this.deliverGroup(group, keyring, deadline)
      );
    } catch (error) {
      this.logger.error('Integration delivery tick failed', error);
    } finally {
      this.isRunning = false;
    }
  }

  private async deliverGroup(
    deliveries: IntegrationDeliveryOrm[],
    keyring: SecretKeyring,
    deadline: number
  ): Promise<void> {
    const first = deliveries[0];
    const connection = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      first.connectionId,
      first.workspaceId
    );

    for (const delivery of deliveries) {
      try {
        if (Date.now() > deadline) {
          await this.release(delivery);
          continue;
        }
        await this.deliver(delivery, connection, keyring);
      } catch (error) {
        this.logger.error(`Delivery ${delivery.id} could not be processed`, error);
      }
    }
  }

  private async deliver(
    delivery: IntegrationDeliveryOrm,
    connection: IntegrationConnectionOrm | null,
    keyring: SecretKeyring
  ): Promise<void> {
    const attempts = delivery.attempts;

    if (!connection) {
      await this.markDead(delivery, attempts, 'The connection was removed', null);
      return;
    }

    const current = await this.connectionService.findByIdAndWorkspaceId(
      connection.id,
      connection.workspaceId
    );
    if (current?.status !== IntegrationConnectionStatus.ACTIVE) {
      await this.release(delivery);
      return;
    }

    const provider = this.registry.get(connection.provider);
    const target = delivery.targetId
      ? await this.targetService.findByIdAndWorkspaceId(delivery.targetId, delivery.workspaceId)
      : null;

    try {
      const outcome = await this.resolveOutcome(
        delivery,
        attempts,
        connection,
        target,
        provider,
        keyring
      );
      await this.applyOutcome(delivery, attempts, outcome, target, provider);
    } catch (error) {
      await this.handleFailure(delivery, attempts, connection, target, provider, error);
    }
  }

  private async resolveOutcome(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    connection: IntegrationConnectionOrm,
    target: IntegrationTargetOrm | null,
    provider: IIssueTrackerProvider | null,
    keyring: SecretKeyring
  ): Promise<DeliveryOutcome> {
    if (!provider) return dead('This issue tracker is not supported');
    if (!target) return dead('The target was removed');

    const context = buildProviderContext(connection, keyring);
    return this.perform(delivery, attempts, connection, target, provider, context);
  }

  private async applyOutcome(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    outcome: DeliveryOutcome,
    target: IntegrationTargetOrm | null,
    provider: IIssueTrackerProvider | null
  ): Promise<void> {
    switch (outcome.status) {
      case 'done':
        await this.deliveryService.updateById(delivery.id, {
          status: IntegrationDeliveryStatus.SUCCEEDED,
          externalRef: outcome.externalRef,
          lockedUntil: null,
          lastError: null,
          lastStatusCode: null,
          completedAt: new Date(),
        });
        return;

      case 'wait':
        if (!isWithinMaxAge(delivery.createdAt)) {
          await this.markDead(
            delivery,
            attempts,
            'Gave up waiting for the issue to be created',
            null
          );
          return;
        }
        await this.deliveryService.updateById(delivery.id, {
          status: IntegrationDeliveryStatus.PENDING,
          attempts: Math.max(0, attempts - 1),
          lockedUntil: null,
          nextAttemptAt: new Date(
            Math.max(Date.now() + WAIT_FOR_CREATE_DELAY_MS, outcome.retryAt.getTime())
          ),
        });
        return;

      case 'dead':
        await this.markDead(
          delivery,
          attempts,
          outcome.reason,
          null,
          target,
          provider,
          outcome.timelineMessage
        );
        return;
    }
  }

  private perform(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    connection: IntegrationConnectionOrm,
    target: IntegrationTargetOrm,
    provider: IIssueTrackerProvider,
    context: ProviderContext
  ): Promise<DeliveryOutcome> {
    switch (delivery.variant) {
      case IntegrationDeliveryVariant.CREATE_ISSUE:
        return this.createIssue(delivery, attempts, connection, target, provider, context);
      case IntegrationDeliveryVariant.ADD_COMMENT:
      case IntegrationDeliveryVariant.RESOLVE_ISSUE:
        return this.updateIssue(delivery, target, provider, context);
      default:
        return Promise.resolve(dead(`Unknown delivery variant ${String(delivery.variant)}`));
    }
  }

  private async createIssue(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    connection: IntegrationConnectionOrm,
    target: IntegrationTargetOrm,
    provider: IIssueTrackerProvider,
    context: ProviderContext
  ): Promise<DeliveryOutcome> {
    const { payload } = delivery;

    const existing = await this.externalIssueService.findByIncidentIdAndTargetId(
      delivery.incidentId,
      target.id,
      delivery.workspaceId
    );
    if (existing) return done(existing.externalKey);

    const reused = await this.reuseOpenIssue(delivery, connection, target, provider, context);
    if (reused) return done(reused);

    if (payload.origin !== 'manual') {
      const recent = await this.externalIssueService.countAutoCreatedSince(
        target.id,
        delivery.workspaceId,
        new Date(Date.now() - HOUR_MS)
      );
      if (recent >= AUTO_CREATE_CAP_PER_HOUR) {
        return dead(
          'Skipped: too many issues filed into this target in the last hour',
          `Not filed: more than ${AUTO_CREATE_CAP_PER_HOUR} issues went into ${target.name} in the last hour`
        );
      }
    }

    // A retried attempt — or the first one after a manual retry, which keeps
    // `lastError` — may follow a call that filed the issue but never answered.
    const mayExist = attempts > 1 || Boolean(delivery.lastError);
    const found =
      mayExist && payload.marker
        ? await provider.findIssueByMarker(context, target.containerId, payload.marker)
        : null;
    const issue =
      found ??
      (await provider.createIssue(context, target.containerId, {
        title: payload.title ?? 'Statter incident',
        body: payload.body,
        labels: payload.labels ?? [],
        priority: payload.priority ?? null,
      }));

    await this.externalIssueService.create({
      workspaceId: delivery.workspaceId,
      incidentId: delivery.incidentId,
      connectionId: connection.id,
      targetId: target.id,
      provider: connection.provider,
      externalId: issue.externalId,
      externalKey: issue.externalKey,
      externalUrl: issue.externalUrl,
      externalState: issue.state,
      externalAssignee: issue.assignee,
      origin:
        payload.origin === 'manual'
          ? IncidentExternalIssueOrigin.MANUAL
          : IncidentExternalIssueOrigin.AUTO,
      createdById: payload.createdById ?? null,
      lastSyncedAt: new Date(),
    });

    await this.incidentEventService.record({
      incidentId: delivery.incidentId,
      type: IncidentEventType.EXTERNAL_ISSUE_LINKED,
      message: `Created ${provider.displayName} issue ${issue.externalKey}`,
      metadata: {
        provider: connection.provider,
        externalKey: issue.externalKey,
        externalUrl: issue.externalUrl,
        targetId: target.id,
        targetName: target.name,
      },
    });

    return done(issue.externalKey);
  }

  private async reuseOpenIssue(
    delivery: IntegrationDeliveryOrm,
    connection: IntegrationConnectionOrm,
    target: IntegrationTargetOrm,
    provider: IIssueTrackerProvider,
    context: ProviderContext
  ): Promise<string | null> {
    const { payload } = delivery;
    if (!target.config.reuseOpenIssueForMonitor || !payload.monitorId) return null;

    const open = await this.externalIssueService.findOpenByMonitorIdAndTargetId(
      payload.monitorId,
      target.id,
      delivery.workspaceId
    );
    if (!open || open.connectionId !== connection.id || open.incidentId === delivery.incidentId) {
      return null;
    }

    const fresh = await provider.getIssueState(context, open);
    if (fresh.state !== 'open') {
      await this.externalIssueService.updateById(open.id, {
        externalState: fresh.state,
        externalAssignee: fresh.assignee,
        lastSyncedAt: new Date(),
      });
      return null;
    }

    if (payload.reuseCommentPostedFor !== open.externalId) {
      await provider.addComment(context, open, payload.reopenBody ?? payload.body);
      await this.saveProgress(delivery, { reuseCommentPostedFor: open.externalId });
    }

    await this.externalIssueService.create({
      workspaceId: delivery.workspaceId,
      incidentId: delivery.incidentId,
      connectionId: connection.id,
      targetId: target.id,
      provider: connection.provider,
      externalId: open.externalId,
      externalKey: open.externalKey,
      externalUrl: open.externalUrl,
      externalState: fresh.state,
      externalAssignee: fresh.assignee,
      origin:
        payload.origin === 'manual'
          ? IncidentExternalIssueOrigin.MANUAL
          : IncidentExternalIssueOrigin.AUTO,
      createdById: payload.createdById ?? null,
      lastSyncedAt: new Date(),
    });

    await this.incidentEventService.record({
      incidentId: delivery.incidentId,
      type: IncidentEventType.EXTERNAL_ISSUE_LINKED,
      message: `Following the still-open ${provider.displayName} issue ${open.externalKey}`,
      metadata: {
        provider: connection.provider,
        externalKey: open.externalKey,
        externalUrl: open.externalUrl,
        targetId: target.id,
        reused: true,
      },
    });

    return open.externalKey;
  }

  private async updateIssue(
    delivery: IntegrationDeliveryOrm,
    target: IntegrationTargetOrm,
    provider: IIssueTrackerProvider,
    context: ProviderContext
  ): Promise<DeliveryOutcome> {
    const link = await this.externalIssueService.findByIncidentIdAndTargetId(
      delivery.incidentId,
      target.id,
      delivery.workspaceId
    );

    if (!link) {
      const create = await this.deliveryService.findByDedupeKey(
        createDedupeKey(delivery.incidentId, target.id),
        delivery.workspaceId
      );
      const isCreating =
        create?.status === IntegrationDeliveryStatus.PENDING ||
        create?.status === IntegrationDeliveryStatus.IN_FLIGHT;
      if (create && isCreating) return { status: 'wait', retryAt: create.nextAttemptAt };
      return dead('There is no linked issue to update');
    }

    if (delivery.variant === IntegrationDeliveryVariant.ADD_COMMENT) {
      await provider.addComment(context, link, delivery.payload.body);
      return done(link.externalKey);
    }

    if (!delivery.payload.commentPosted) {
      await provider.addComment(context, link, delivery.payload.body);
      await this.saveProgress(delivery, { commentPosted: true });
    }

    if (delivery.payload.close) {
      const closed = await provider.closeIssue(context, link);
      await this.externalIssueService.updateById(link.id, {
        externalState: closed.state,
        externalAssignee: closed.assignee,
        lastSyncedAt: new Date(),
      });
    }
    return done(link.externalKey);
  }

  private async handleFailure(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    connection: IntegrationConnectionOrm,
    target: IntegrationTargetOrm | null,
    provider: IIssueTrackerProvider | null,
    error: unknown
  ): Promise<void> {
    const notCounted = Math.max(0, attempts - 1);

    const message = describeDeliveryError(error);
    const statusCode = getErrorStatus(error);
    const decision = classifyDeliveryFailure(error, attempts, delivery.maxAttempts);

    this.logger.warn(
      `Delivery ${delivery.id} (${delivery.variant}) attempt ${attempts} failed: ${message} → ${decision.action}`
    );
    if (message.startsWith('Unexpected')) {
      this.logger.error(`Delivery ${delivery.id} hit an unexpected error`, error);
    }

    switch (decision.action) {
      case 'reschedule':
        if (!isWithinMaxAge(delivery.createdAt)) {
          await this.markDead(delivery, attempts, message, statusCode, target, provider);
          return;
        }
        await this.deliveryService.updateById(delivery.id, {
          status: IntegrationDeliveryStatus.PENDING,
          attempts: notCounted,
          lockedUntil: null,
          nextAttemptAt: new Date(Date.now() + decision.delayMs),
          lastError: message,
          lastStatusCode: statusCode,
        });
        return;

      case 'reauth':
        await this.connectionService.markNeedsReauth(
          connection.id,
          'The tracker rejected the credentials — reconnect to resume deliveries'
        );
        await this.deliveryService.updateById(delivery.id, {
          status: IntegrationDeliveryStatus.PENDING,
          attempts: notCounted,
          lockedUntil: null,
          lastError: message,
          lastStatusCode: statusCode,
        });
        return;

      case 'retry':
        await this.deliveryService.updateById(delivery.id, {
          status: IntegrationDeliveryStatus.PENDING,
          lockedUntil: null,
          nextAttemptAt: new Date(Date.now() + decision.delayMs),
          lastError: message,
          lastStatusCode: statusCode,
        });
        return;

      case 'dead':
        await this.markDead(delivery, attempts, message, statusCode, target, provider);
        return;
    }
  }

  private async markDead(
    delivery: IntegrationDeliveryOrm,
    attempts: number,
    message: string,
    statusCode: number | null,
    target?: IntegrationTargetOrm | null,
    provider?: IIssueTrackerProvider | null,
    timelineMessage?: string
  ): Promise<void> {
    await this.deliveryService.updateById(delivery.id, {
      status: IntegrationDeliveryStatus.DEAD,
      attempts,
      lockedUntil: null,
      lastError: message,
      lastStatusCode: statusCode,
      completedAt: new Date(),
    });

    if (delivery.variant !== IntegrationDeliveryVariant.CREATE_ISSUE) return;

    const where = [provider?.displayName, target?.name].filter(Boolean).join(' · ');
    await this.incidentEventService.record({
      incidentId: delivery.incidentId,
      type: IncidentEventType.EXTERNAL_ISSUE_FAILED,
      message: timelineMessage ?? `Failed to create an issue${where ? ` in ${where}` : ''}`,
      metadata: { deliveryId: delivery.id, targetId: delivery.targetId, statusCode },
    });
  }

  private async saveProgress(
    delivery: IntegrationDeliveryOrm,
    progress: Partial<IntegrationDeliveryPayload>
  ): Promise<void> {
    delivery.payload = { ...delivery.payload, ...progress };
    await this.deliveryService.updateById(delivery.id, { payload: delivery.payload });
  }

  private async release(delivery: IntegrationDeliveryOrm): Promise<void> {
    await this.deliveryService.updateById(delivery.id, {
      status: IntegrationDeliveryStatus.PENDING,
      attempts: Math.max(0, delivery.attempts - 1),
      lockedUntil: null,
    });
  }
}
