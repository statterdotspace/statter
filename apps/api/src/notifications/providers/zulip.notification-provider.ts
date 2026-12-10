import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { removeTrailingSlashes } from '@statter/utils';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, ZulipNotificationConfig } from '../types/notification.types';
import { notificationFacts, notificationHeadline } from '../helpers/render-notification';

const DEFAULT_TOPIC = 'Statter alerts';

/**
 * Zulip, through the REST API with a bot's credentials — Zulip has no
 * Slack-style incoming webhook of its own, so the destination stores the realm,
 * the bot email and its API key.
 *
 * The API takes form-encoded parameters (not JSON) and HTTP Basic auth, and
 * `to` is a JSON-encoded channel name, exactly as the documented request does
 * it. Content is Zulip markdown.
 */
@Injectable()
export class ZulipNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.ZULIP;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { realmUrl, botEmail, apiKey, channel, topic } =
      config as unknown as ZulipNotificationConfig;

    if (!realmUrl) throw new Error('Zulip realm URL is not configured');
    if (!botEmail || !apiKey) throw new Error('Zulip bot credentials are not configured');
    if (!channel) throw new Error('Zulip channel is not configured');

    const body = new URLSearchParams({
      // `stream` is the value every supported server release understands;
      // `channel` is only accepted from Zulip 9.0 on.
      type: 'stream',
      to: JSON.stringify(channel),
      topic: topic?.trim() || DEFAULT_TOPIC,
      content: this.buildContent(payload),
    });

    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(
      this.httpService.post(`${removeTrailingSlashes(realmUrl)}/api/v1/messages`, body.toString(), {
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        auth: { username: botEmail, password: apiKey },
      })
    );
  }

  private buildContent(payload: NotificationPayload): string {
    const facts = notificationFacts(payload).map(([label, value]) => `* **${label}:** ${value}`);

    return [`**${notificationHeadline(payload)}**`, '', payload.summary, '', ...facts].join('\n');
  }
}
