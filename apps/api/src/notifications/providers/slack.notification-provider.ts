import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, SlackNotificationConfig } from '../types/notification.types';
import { notificationFacts, notificationHeadline } from '../helpers/render-notification';

/** Slack refuses a section with more than ten fields. */
const MAX_SECTION_FIELDS = 10;

@Injectable()
export class SlackNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.SLACK;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl } = config as unknown as SlackNotificationConfig;
    if (!webhookUrl) throw new Error('Slack webhook URL is not configured');

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(this.httpService.post(webhookUrl, this.buildBody(payload)));
  }

  private buildBody(payload: NotificationPayload): object {
    const fields = notificationFacts(payload)
      .slice(0, MAX_SECTION_FIELDS)
      .map(([label, value]) => ({ type: 'mrkdwn', text: `*${label}:*\n${value}` }));

    return {
      text: notificationHeadline(payload),
      blocks: [
        {
          type: 'header',
          text: { type: 'plain_text', text: notificationHeadline(payload), emoji: true },
        },
        { type: 'section', text: { type: 'mrkdwn', text: payload.summary } },
        { type: 'section', fields },
      ],
    };
  }
}
