import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IncidentSeverity, NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, OpsgenieNotificationConfig } from '../types/notification.types';

/** Opsgenie priorities, highest first. */
const PRIORITY_MAP: Record<IncidentSeverity, string> = {
  [IncidentSeverity.SEV1]: 'P1',
  [IncidentSeverity.SEV2]: 'P2',
  [IncidentSeverity.SEV3]: 'P3',
};

@Injectable()
export class OpsgenieNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.OPSGENIE;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { apiKey, region } = config as unknown as OpsgenieNotificationConfig;
    if (!apiKey) throw new Error('Opsgenie API key is not configured');

    const baseUrl =
      region?.toLowerCase() === 'eu'
        ? 'https://api.eu.opsgenie.com/v2/alerts'
        : 'https://api.opsgenie.com/v2/alerts';

    const headers = { authorization: `GenieKey ${apiKey}` };

    // The alias is the incident id, so a close lands on the alert that the
    // open created rather than opening a second one.
    if (payload.variant === 'resolved') {
      await firstValueFrom(
        this.httpService.post(
          `${baseUrl}/${encodeURIComponent(payload.incidentId)}/close?identifierType=alias`,
          { note: `Resolved after ${payload.durationSeconds ?? 0}s` },
          { headers }
        )
      );
      return;
    }

    await firstValueFrom(
      this.httpService.post(
        baseUrl,
        {
          message: `${payload.monitorName}: ${payload.summary}`,
          alias: payload.incidentId,
          description: payload.errorMessage ?? payload.summary,
          priority: PRIORITY_MAP[payload.severity],
          source: 'Statter',
          tags: [payload.environment, payload.trigger, ...payload.tags],
          details: {
            monitorId: payload.monitorId,
            url: payload.monitorUrl,
            region: payload.region,
            statusCode: String(payload.statusCode ?? ''),
            latencyMs: String(payload.latencyMs ?? ''),
          },
        },
        { headers }
      )
    );
  }
}
