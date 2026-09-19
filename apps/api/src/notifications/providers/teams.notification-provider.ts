import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, TeamsNotificationConfig } from '../types/notification.types';

const THEME_BY_VARIANT: Record<string, string> = {
  opened: 'DC2626',
  escalated: 'EA580C',
  acknowledged: 'CA8A04',
  resolved: '16A34A',
  test: '6B7280',
};

/**
 * Microsoft Teams incoming webhook. Uses the MessageCard format, which every
 * Teams webhook still renders without an app manifest.
 */
@Injectable()
export class TeamsNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.TEAMS;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl } = config as unknown as TeamsNotificationConfig;
    if (!webhookUrl) throw new Error('Teams webhook URL is not configured');

    const facts = [
      { name: 'Severity', value: payload.severity.toUpperCase() },
      { name: 'Environment', value: payload.environment },
      { name: 'Region', value: payload.region },
      { name: 'Checked at', value: payload.checkedAt.toISOString() },
    ];

    if (payload.monitorUrl) facts.push({ name: 'URL', value: payload.monitorUrl });
    if (payload.errorMessage) facts.push({ name: 'Error', value: payload.errorMessage });

    await firstValueFrom(
      this.httpService.post(webhookUrl, {
        '@type': 'MessageCard',
        '@context': 'https://schema.org/extensions',
        themeColor: THEME_BY_VARIANT[payload.variant] ?? THEME_BY_VARIANT['opened'],
        summary: `${payload.monitorName} — ${payload.variant}`,
        title: `${payload.monitorName} — ${payload.variant}`,
        text: payload.summary,
        sections: [{ facts }],
      })
    );
  }
}
