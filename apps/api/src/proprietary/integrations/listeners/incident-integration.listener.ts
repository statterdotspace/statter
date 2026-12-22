// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  IncidentEventType,
  IncidentOrm,
  IntegrationConnectionStatus,
  IntegrationTargetOrm,
  UserOrm,
} from '@statter/database';
import {
  INCIDENT_ACKNOWLEDGED_EVENT,
  INCIDENT_OPENED_EVENT,
  INCIDENT_RESOLVED_EVENT,
  INCIDENT_TIMELINE_EVENT,
  IncidentAcknowledgedEvent,
  IncidentOpenedEvent,
  IncidentResolvedEvent,
  IncidentTimelineEvent,
} from '../../../incident/events/incident-lifecycle.events';
import {
  getRoutedIntegrationTargetIds,
  isIssueTrackerRoutingRule,
} from '../../../notifications/helpers/match-rule';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { TagService } from '../../../tag/tag.service';
import { WorkspaceService } from '../../../workspace/workspace.service';
import {
  buildCommentDelivery,
  buildCreateIssueDelivery,
  buildIncidentLink,
  buildResolveDelivery,
} from '../lib/build-deliveries';
import { renderResolvedComment, renderTimelineComment } from '../lib/render-issue';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

const SYNCED_TIMELINE_TYPES = new Set<IncidentEventType>([
  IncidentEventType.COMMENTED,
  IncidentEventType.ASSIGNED,
  IncidentEventType.SEVERITY_CHANGED,
]);

@Injectable()
export class IncidentIntegrationListener {
  private readonly logger = new Logger(IncidentIntegrationListener.name);

  constructor(
    private readonly notificationRuleService: NotificationRuleService,
    private readonly targetService: IntegrationTargetService,
    private readonly externalIssueService: IncidentExternalIssueService,
    private readonly deliveryService: IntegrationDeliveryService,
    private readonly tagService: TagService,
    private readonly workspaceService: WorkspaceService,
    private readonly configService: ConfigService
  ) {}

  @OnEvent(INCIDENT_OPENED_EVENT)
  async handleOpened(event: IncidentOpenedEvent): Promise<void> {
    try {
      const { incident, monitor } = event;
      const rules = await this.notificationRuleService.findAllByWorkspaceId(incident.workspaceId);
      if (!rules.some(isIssueTrackerRoutingRule)) return;

      const tags = await this.tagService.findNamesByMonitorId(monitor.id);
      const targetIds = getRoutedIntegrationTargetIds(rules, incident, {
        environment: monitor.environment,
        tags,
      });
      if (targetIds.length === 0) return;

      const targets = this.deliverable(
        await this.targetService.findByIdsAndWorkspaceId(targetIds, incident.workspaceId)
      );
      if (targets.length === 0) return;

      const incidentUrl = await this.getIncidentUrl(incident);
      await this.deliveryService.enqueue(
        targets.map((target) =>
          buildCreateIssueDelivery({
            incident,
            monitor,
            target,
            tags,
            incidentUrl,
            origin: 'auto',
          })
        )
      );
    } catch (error) {
      this.logger.error(
        `Could not enqueue issue creation for incident=${event.incident.id}`,
        error
      );
    }
  }

  @OnEvent(INCIDENT_RESOLVED_EVENT)
  async handleResolved(event: IncidentResolvedEvent): Promise<void> {
    try {
      const { incident } = event;
      const targets = await this.findSyncedTargets(incident);
      if (targets.length === 0) return;

      const body = renderResolvedComment({
        durationSeconds: event.durationSeconds,
        incidentUrl: await this.getIncidentUrl(incident),
      });
      await this.deliveryService.enqueue(
        targets.map((target) => buildResolveDelivery({ incidentId: incident.id, target, body }))
      );
    } catch (error) {
      this.logger.error(
        `Could not enqueue issue resolution for incident=${event.incident.id}`,
        error
      );
    }
  }

  @OnEvent(INCIDENT_ACKNOWLEDGED_EVENT)
  async handleAcknowledged(event: IncidentAcknowledgedEvent): Promise<void> {
    if (!event.eventId) return;

    try {
      await this.enqueueComments(event.incident, event.eventId, 'Incident acknowledged', null);
    } catch (error) {
      this.logger.error(`Could not enqueue issue comment for incident=${event.incident.id}`, error);
    }
  }

  @OnEvent(INCIDENT_TIMELINE_EVENT)
  async handleTimeline(event: IncidentTimelineEvent): Promise<void> {
    if (!SYNCED_TIMELINE_TYPES.has(event.event.type)) return;

    try {
      await this.enqueueComments(
        event.incident,
        event.event.id,
        this.describeTimelineEvent(event),
        this.getDisplayName(event.actor)
      );
    } catch (error) {
      this.logger.error(`Could not enqueue issue comment for incident=${event.incident.id}`, error);
    }
  }

  private async enqueueComments(
    incident: IncidentOrm,
    incidentEventId: string,
    message: string,
    actorName: string | null
  ): Promise<void> {
    const targets = (await this.findSyncedTargets(incident)).filter(
      (target) => target.config.syncComments
    );
    if (targets.length === 0) return;

    const body = renderTimelineComment({
      actorName,
      message,
      incidentUrl: await this.getIncidentUrl(incident),
    });
    await this.deliveryService.enqueue(
      targets.map((target) =>
        buildCommentDelivery({ incidentId: incident.id, incidentEventId, target, body })
      )
    );
  }

  private async findSyncedTargets(incident: IncidentOrm): Promise<IntegrationTargetOrm[]> {
    const [linked, pending] = await Promise.all([
      this.externalIssueService.findLinkedTargetIds(incident.id, incident.workspaceId),
      this.deliveryService.findTargetIdsWithPendingCreate(incident.id, incident.workspaceId),
    ]);
    const targetIds = [...new Set([...linked, ...pending])];
    if (targetIds.length === 0) return [];

    return this.deliverable(
      await this.targetService.findByIdsAndWorkspaceId(targetIds, incident.workspaceId)
    );
  }

  private deliverable(targets: IntegrationTargetOrm[]): IntegrationTargetOrm[] {
    return targets.filter(
      (target) =>
        target.enabled && target.connection?.status !== IntegrationConnectionStatus.SUSPENDED
    );
  }

  private describeTimelineEvent({ event, incident }: IncidentTimelineEvent): string {
    switch (event.type) {
      case IncidentEventType.COMMENTED:
        return event.message ?? '';
      case IncidentEventType.ASSIGNED:
        return event.metadata?.['assigneeId']
          ? 'Incident assigned to a responder'
          : 'Incident unassigned';
      case IncidentEventType.SEVERITY_CHANGED:
        return `Severity changed from ${String(event.metadata?.['from'] ?? incident.severity).toUpperCase()} to ${String(event.metadata?.['to'] ?? '').toUpperCase()}`;
      default:
        return event.message ?? '';
    }
  }

  private getDisplayName(user: UserOrm | null): string | null {
    if (!user) return null;
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return name || null;
  }

  private async getIncidentUrl(incident: IncidentOrm): Promise<string> {
    const workspace = await this.workspaceService.findById(incident.workspaceId);
    return buildIncidentLink(
      this.configService.get<string>('app.frontendUrl'),
      workspace?.slug ?? '',
      incident
    );
  }
}
