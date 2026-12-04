import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { MattermostNotificationConfig, NotificationPayload } from '../types/notification.types';
import { notificationHeadline } from '../helpers/render-notification';
import { attachmentColor, legacyAttachmentFields } from '../helpers/legacy-attachment';

/**
 * Mattermost incoming webhook. Mattermost renders the legacy Slack-style
 * message attachment but not Slack's Block Kit, so the body is `text` plus a
 * top-level `attachments` array — inside `props` the attachments are dropped.
 *
 * Markdown here is standard, not Slack's: emphasis is `**bold**`, so the
 * headline is sent as plain text and the formatting is left to the attachment.
 */
@Injectable()
export class MattermostNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.MATTERMOST;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl, channel } = config as unknown as MattermostNotificationConfig;
    if (!webhookUrl) throw new Error('Mattermost webhook URL is not configured');

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(this.httpService.post(webhookUrl, this.buildBody(payload, channel)));
  }

  private buildBody(payload: NotificationPayload, channel?: string): object {
    const headline = notificationHeadline(payload);

    return {
      text: headline,
      // Overriding the channel is optional; without it the post lands in the
      // channel the webhook was created against.
      ...(channel ? { channel } : {}),
      attachments: [
        {
          // Required: what clients without attachment rendering fall back to.
          fallback: headline,
          color: attachmentColor(payload.variant),
          title: payload.monitorName,
          ...(this.linkable(payload.monitorUrl) ? { title_link: payload.monitorUrl } : {}),
          text: payload.summary,
          fields: legacyAttachmentFields(payload),
          footer: `Statter · ${payload.checkedAt.toISOString()}`,
        },
      ],
    };
  }

  /** `title_link` has to be a real URL — a TCP or DNS target is not one. */
  private linkable(monitorUrl: string): boolean {
    return /^https?:\/\//i.test(monitorUrl);
  }
}
