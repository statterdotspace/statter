import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { createHmac } from 'crypto';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, WebhookNotificationConfig } from '../types/notification.types';

/**
 * The escape hatch: any event as a signed JSON POST. If a system can receive an
 * HTTP request — including the internal service someone built last year — it
 * can be an integration.
 *
 * Deliveries carry `X-Statter-Signature`, an HMAC SHA-256 over the exact bytes
 * that were sent. Receivers must compare against the raw body, not a re-encoded
 * object, or a whitespace difference will fail verification.
 */
@Injectable()
export class WebhookNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.WEBHOOK;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { url, signingSecret } = config as unknown as WebhookNotificationConfig;
    if (!url) throw new Error('Webhook URL is not configured');

    const body = JSON.stringify({
      event: `incident.${payload.variant}`,
      sentAt: new Date().toISOString(),
      data: {
        incidentId: payload.incidentId,
        severity: payload.severity,
        trigger: payload.trigger,
        summary: payload.summary,
        monitor: {
          id: payload.monitorId,
          name: payload.monitorName,
          url: payload.monitorUrl,
          environment: payload.environment,
          tags: payload.tags,
          projectId: payload.projectId,
        },
        check: {
          status: payload.status,
          statusCode: payload.statusCode,
          latencyMs: payload.latencyMs,
          region: payload.region,
          errorMessage: payload.errorMessage,
          checkedAt: payload.checkedAt.toISOString(),
        },
        durationSeconds: payload.durationSeconds ?? null,
        escalationTier: payload.escalationTier ?? null,
      },
    });

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-statter-event': `incident.${payload.variant}`,
    };

    if (signingSecret) {
      headers['x-statter-signature'] = createHmac('sha256', signingSecret)
        .update(body)
        .digest('hex');
    }

    await firstValueFrom(this.httpService.post(url, body, { headers }));
  }
}
