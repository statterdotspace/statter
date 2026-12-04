import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IncidentSeverity, NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import {
  NotificationPayload,
  NotificationVariant,
  SplunkOnCallNotificationConfig,
} from '../types/notification.types';
import {
  notificationDetailsText,
  notificationHeadline,
  severityLabel,
} from '../helpers/render-notification';

/**
 * What each moment in an incident's life means to Splunk On-Call. A test lands
 * as INFO on purpose: it proves the endpoint works and shows up on the
 * timeline without waking whoever is on call.
 */
const MESSAGE_TYPE_BY_VARIANT: Record<NotificationVariant, string> = {
  opened: 'CRITICAL',
  escalated: 'CRITICAL',
  acknowledged: 'ACKNOWLEDGEMENT',
  resolved: 'RECOVERY',
  test: 'INFO',
};

/**
 * Splunk On-Call (formerly VictorOps), through its REST endpoint integration.
 *
 * `entity_id` is the incident id and must stay byte-identical across the whole
 * life-cycle: it is what lets a RECOVERY close the incident that the CRITICAL
 * opened, rather than leaving a stale page behind. Same contract as the
 * PagerDuty `dedup_key` and the Opsgenie alias.
 */
@Injectable()
export class SplunkOnCallNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.SPLUNK_ONCALL;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { restUrl } = config as unknown as SplunkOnCallNotificationConfig;
    if (!restUrl) throw new Error('Splunk On-Call REST endpoint URL is not configured');

    const body: Record<string, unknown> = {
      message_type: this.messageType(payload),
      entity_id: payload.incidentId,
      entity_display_name: `${payload.monitorName} — ${severityLabel(payload.severity)}`,
      state_message: `${notificationHeadline(payload)}\n\n${payload.summary}\n\n${notificationDetailsText(payload)}`,
      monitoring_tool: 'Statter',
    };

    // Annotations ride along on everything except a RECOVERY, which the docs
    // say must not carry them.
    if (payload.variant !== 'resolved' && /^https?:\/\//i.test(payload.monitorUrl)) {
      body['vo_annotate.u.Monitor'] = payload.monitorUrl;
    }

    // The URL carries its own REST endpoint key and routing key.
    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(
      this.httpService.post(restUrl, body, {
        headers: { 'content-type': 'application/json' },
      })
    );
  }

  /** A SEV-3 is a warning, not a page — the rest keep their variant's type. */
  private messageType(payload: NotificationPayload): string {
    const byVariant = MESSAGE_TYPE_BY_VARIANT[payload.variant] ?? 'CRITICAL';

    return byVariant === 'CRITICAL' && payload.severity === IncidentSeverity.SEV3
      ? 'WARNING'
      : byVariant;
  }
}
