import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, RootlyNotificationConfig } from '../types/notification.types';
import {
  notificationDetailsText,
  notificationHeadline,
  severityLabel,
} from '../helpers/render-notification';

/**
 * Rootly, through a generic webhook alert source.
 *
 * Rootly maps the body itself, so the field names here are the ones its own
 * documentation maps in its examples: `external_id` is the External Identifier
 * that ties follow-up events to the same alert, and `state` is what its
 * auto-resolution rule watches — send `resolved` with the same identifier and
 * the alert closes.
 *
 * The alert source has to be told which fields those are (External Identifier
 * and State, with `resolved` as the resolving value) before the pairing works;
 * everything else below is extra context to map onto Rootly's own fields.
 */
@Injectable()
export class RootlyNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.ROOTLY;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl, authToken } = config as unknown as RootlyNotificationConfig;
    if (!webhookUrl) throw new Error('Rootly webhook URL is not configured');

    // The URL may instead carry its own `?secret=`, so the token is optional.
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (authToken) headers['authorization'] = `Bearer ${authToken}`;

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(this.httpService.post(webhookUrl, this.buildBody(payload), { headers }));
  }

  private buildBody(payload: NotificationPayload): object {
    return {
      title: notificationHeadline(payload),
      description: [payload.summary, '', notificationDetailsText(payload)].join('\n'),
      external_id: payload.incidentId,
      state: payload.variant === 'resolved' ? 'resolved' : 'triggered',
      source: 'Statter',
      severity: severityLabel(payload.severity),
      environment: payload.environment,
      region: payload.region,
      monitor: payload.monitorName,
      url: payload.monitorUrl,
    };
  }
}
