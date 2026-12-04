import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IncidentSeverity, NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, SquadcastNotificationConfig } from '../types/notification.types';
import {
  notificationDetailsText,
  notificationHeadline,
  severityLabel,
} from '../helpers/render-notification';

/** Tag colours Squadcast shows against the severity, in HTML hex. */
const SEVERITY_TAG_COLOR: Record<IncidentSeverity, string> = {
  [IncidentSeverity.SEV1]: '#DC2626',
  [IncidentSeverity.SEV2]: '#EA580C',
  [IncidentSeverity.SEV3]: '#CA8A04',
};

/**
 * Squadcast, through a service's Incident Webhook.
 *
 * `event_id` is the incident id, which is what a later `status: "resolve"`
 * matches on — so a recovery closes the incident this provider opened instead
 * of leaving it hanging. A resolve deliberately carries nothing else: the
 * documented resolve payload is the status and the event id, and `message` and
 * `description` are not required for it.
 */
@Injectable()
export class SquadcastNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.SQUADCAST;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl } = config as unknown as SquadcastNotificationConfig;
    if (!webhookUrl) throw new Error('Squadcast webhook URL is not configured');

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(
      this.httpService.post(webhookUrl, this.buildBody(payload), {
        headers: { 'content-type': 'application/json' },
      })
    );
  }

  private buildBody(payload: NotificationPayload): object {
    if (payload.variant === 'resolved') {
      return { status: 'resolve', event_id: payload.incidentId };
    }

    const description = [payload.summary, '', notificationDetailsText(payload)].join('\n');

    return {
      message: notificationHeadline(payload),
      description,
      status: 'trigger',
      event_id: payload.incidentId,
      tags: {
        severity: {
          value: severityLabel(payload.severity),
          color: SEVERITY_TAG_COLOR[payload.severity],
        },
        environment: payload.environment,
        trigger: payload.trigger,
        region: payload.region,
      },
    };
  }
}
