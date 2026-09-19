import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IncidentSeverity, NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, PagerDutyNotificationConfig } from '../types/notification.types';

const EVENTS_API_URL = 'https://events.pagerduty.com/v2/enqueue';

/** PagerDuty's own severity vocabulary. */
const SEVERITY_MAP: Record<IncidentSeverity, string> = {
  [IncidentSeverity.SEV1]: 'critical',
  [IncidentSeverity.SEV2]: 'error',
  [IncidentSeverity.SEV3]: 'warning',
};

/**
 * Keeps PagerDuty as the pager of record while Statter stays the thing that
 * detects the problem. `dedup_key` is the incident id, so resolving here
 * resolves there instead of leaving a stale page behind.
 */
@Injectable()
export class PagerDutyNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.PAGERDUTY;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { routingKey } = config as unknown as PagerDutyNotificationConfig;
    if (!routingKey) throw new Error('PagerDuty routing key is not configured');

    const eventAction = payload.variant === 'resolved' ? 'resolve' : 'trigger';

    await firstValueFrom(
      this.httpService.post(EVENTS_API_URL, {
        routing_key: routingKey,
        event_action: eventAction,
        dedup_key: payload.incidentId,
        payload: {
          summary: `${payload.monitorName}: ${payload.summary}`,
          source: payload.monitorUrl || payload.monitorName,
          severity: SEVERITY_MAP[payload.severity],
          timestamp: payload.checkedAt.toISOString(),
          component: payload.environment,
          group: payload.projectId,
          class: payload.trigger,
          custom_details: {
            region: payload.region,
            statusCode: payload.statusCode,
            latencyMs: payload.latencyMs,
            error: payload.errorMessage,
            tags: payload.tags,
          },
        },
      })
    );
  }
}
