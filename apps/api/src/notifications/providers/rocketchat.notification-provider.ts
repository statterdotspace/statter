import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, RocketChatNotificationConfig } from '../types/notification.types';
import { notificationHeadline } from '../helpers/render-notification';
import { attachmentColor, legacyAttachmentFields } from '../helpers/legacy-attachment';

/**
 * Rocket.Chat incoming webhook. The body has to follow Rocket.Chat's own
 * post-message schema: since 6.2 anything outside it is rejected outright with
 * `error-invalid-params`, so there is deliberately no `fallback`, `username`,
 * `icon_emoji` or `footer` here — and no Slack `blocks`, which Rocket.Chat
 * refuses as well. The attachment itself is the familiar legacy shape.
 */
@Injectable()
export class RocketChatNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.ROCKETCHAT;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl, channel } = config as unknown as RocketChatNotificationConfig;
    if (!webhookUrl) throw new Error('Rocket.Chat webhook URL is not configured');

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(this.httpService.post(webhookUrl, this.buildBody(payload, channel)));
  }

  private buildBody(payload: NotificationPayload, channel?: string): object {
    return {
      text: notificationHeadline(payload),
      // Optional: the integration already has a default channel.
      ...(channel ? { channel } : {}),
      attachments: [
        {
          color: attachmentColor(payload.variant),
          title: payload.monitorName,
          ...(this.linkable(payload.monitorUrl) ? { title_link: payload.monitorUrl } : {}),
          text: payload.summary,
          // Rocket.Chat takes `ts` as an ISO-8601 string, not epoch seconds.
          ts: payload.checkedAt.toISOString(),
          fields: legacyAttachmentFields(payload),
        },
      ],
    };
  }

  /** `title_link` has to be a real URL — a TCP or DNS target is not one. */
  private linkable(monitorUrl: string): boolean {
    return /^https?:\/\//i.test(monitorUrl);
  }
}
