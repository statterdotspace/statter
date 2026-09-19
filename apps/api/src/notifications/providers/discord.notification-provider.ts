import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IncidentSeverity, NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { DiscordNotificationConfig, NotificationPayload } from '../types/notification.types';

/** Discord embed sidebar colours, by how bad the news is. */
const COLOR_BY_VARIANT: Record<string, number> = {
  opened: 0xdc2626,
  escalated: 0xea580c,
  acknowledged: 0xca8a04,
  resolved: 0x16a34a,
  test: 0x6b7280,
};

@Injectable()
export class DiscordNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.DISCORD;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl } = config as unknown as DiscordNotificationConfig;
    if (!webhookUrl) throw new Error('Discord webhook URL is not configured');

    const fields = [
      { name: 'Severity', value: this.severityLabel(payload.severity), inline: true },
      { name: 'Environment', value: payload.environment, inline: true },
      { name: 'Region', value: payload.region, inline: true },
    ];

    if (payload.monitorUrl) fields.push({ name: 'URL', value: payload.monitorUrl, inline: false });
    if (payload.statusCode) {
      fields.push({ name: 'Status code', value: String(payload.statusCode), inline: true });
    }
    if (payload.latencyMs !== null) {
      fields.push({ name: 'Latency', value: `${payload.latencyMs}ms`, inline: true });
    }
    if (payload.durationSeconds !== undefined) {
      fields.push({ name: 'Duration', value: `${payload.durationSeconds}s`, inline: true });
    }

    await firstValueFrom(
      this.httpService.post(webhookUrl, {
        embeds: [
          {
            title: `${payload.monitorName} — ${payload.variant}`,
            description: payload.summary,
            color: COLOR_BY_VARIANT[payload.variant] ?? COLOR_BY_VARIANT['opened'],
            fields,
            timestamp: payload.checkedAt.toISOString(),
          },
        ],
      })
    );
  }

  private severityLabel(severity: IncidentSeverity): string {
    return severity.toUpperCase().replace('SEV', 'SEV-');
  }
}
