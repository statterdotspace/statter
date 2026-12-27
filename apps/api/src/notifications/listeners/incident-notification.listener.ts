import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CheckStatus, IncidentOrm, MonitorOrm } from '@statter/database';
import { getMonitorRegionLabel } from '@statter/utils';
import {
  INCIDENT_ACKNOWLEDGED_EVENT,
  INCIDENT_OPENED_EVENT,
  INCIDENT_RESOLVED_EVENT,
  IncidentAcknowledgedEvent,
  IncidentOpenedEvent,
  IncidentResolvedEvent,
} from '../../incident/events/incident-lifecycle.events';
import { NotificationsDispatcher } from '../notifications.dispatcher';
import { NotificationVariant, NotificationPayload } from '../types/notification.types';
import { TagService } from '../../tag/tag.service';

/**
 * Alerting hangs off the incident lifecycle, not off individual failed checks.
 *
 * A monitor checked every 30 seconds produces 120 failures an hour; sending on
 * each one is what teaches a team to mute the channel. One outage now yields
 * exactly one "opened" and one "resolved", with escalation in between.
 */
@Injectable()
export class IncidentNotificationListener {
  private readonly logger = new Logger(IncidentNotificationListener.name);

  constructor(
    private readonly dispatcher: NotificationsDispatcher,
    private readonly tagService: TagService
  ) {}

  @OnEvent(INCIDENT_OPENED_EVENT)
  async handleOpened(event: IncidentOpenedEvent): Promise<void> {
    const tags = await this.tagService.findNamesByMonitorId(event.monitor.id);
    await this.dispatcher.dispatchIncident({
      incident: event.incident,
      monitor: event.monitor,
      payload: this.buildPayload('opened', event.incident, event.monitor, tags),
    });
  }

  @OnEvent(INCIDENT_RESOLVED_EVENT)
  async handleResolved(event: IncidentResolvedEvent): Promise<void> {
    const tags = await this.tagService.findNamesByMonitorId(event.monitor.id);
    await this.dispatcher.dispatchIncident({
      incident: event.incident,
      monitor: event.monitor,
      payload: {
        ...this.buildPayload('resolved', event.incident, event.monitor, tags),
        status: CheckStatus.UP,
        summary: `${event.monitor.name} recovered`,
        durationSeconds: event.durationSeconds,
      },
    });
  }

  /**
   * Only external pagers care about an acknowledgement — it closes their alert
   * so nobody keeps getting called about something already in hand.
   */
  @OnEvent(INCIDENT_ACKNOWLEDGED_EVENT)
  async handleAcknowledged(event: IncidentAcknowledgedEvent): Promise<void> {
    this.logger.debug(`Incident ${event.incident.id} acknowledged — escalation stopped`);
  }

  private buildPayload(
    variant: NotificationVariant,
    incident: IncidentOrm,
    monitor: MonitorOrm,
    tags: string[]
  ): NotificationPayload {
    return {
      variant,
      incidentId: incident.id,
      severity: incident.severity,
      trigger: incident.trigger,
      summary: incident.summary ?? `${monitor.name} is ${incident.cause}`,
      monitorId: monitor.id,
      monitorName: monitor.name,
      monitorUrl: monitor.url ?? '',
      environment: monitor.environment,
      tags,
      workspaceId: incident.workspaceId,
      region: (incident.affectedRegions?.length
        ? incident.affectedRegions
        : (monitor.regions ?? [])
      )
        .map(getMonitorRegionLabel)
        .join(', '),
      status: incident.cause,
      statusCode: null,
      latencyMs: monitor.lastLatencyMs ?? null,
      errorMessage: incident.summary,
      checkedAt: incident.startedAt,
    };
  }
}
