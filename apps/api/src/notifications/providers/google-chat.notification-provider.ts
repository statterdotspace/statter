import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { GoogleChatNotificationConfig, NotificationPayload } from '../types/notification.types';
import {
  escapeHtml,
  notificationFacts,
  notificationHeadline,
  severityLabel,
} from '../helpers/render-notification';

/** A card may hold 100 widgets; the fact list never comes close, but bound it. */
const MAX_FACT_WIDGETS = 50;

/**
 * Google Chat space webhook. Posts a `cardsV2` card — the current card format —
 * with the headline as the message text so the notification preview reads well
 * on its own.
 *
 * Card text fields take a small subset of HTML (`<b>`, `<a>`, `<br>`), not
 * markdown: webhook messages default to Chat's own markup, which does not apply
 * inside cards. Everything interpolated is therefore HTML-escaped.
 */
@Injectable()
export class GoogleChatNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.GOOGLE_CHAT;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { webhookUrl } = config as unknown as GoogleChatNotificationConfig;
    if (!webhookUrl) throw new Error('Google Chat webhook URL is not configured');

    // The webhook URL already carries its own `key` and `token` query params.
    // Failures propagate so the dispatcher can record the attempt as failed.
    await firstValueFrom(
      this.httpService.post(webhookUrl, this.buildBody(payload), {
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      })
    );
  }

  private buildBody(payload: NotificationPayload): object {
    const widgets = notificationFacts(payload)
      .slice(0, MAX_FACT_WIDGETS)
      .map(([label, value]) => ({
        decoratedText: {
          topLabel: label,
          text: this.renderValue(label, value),
          wrapText: true,
        },
      }));

    return {
      text: notificationHeadline(payload),
      cardsV2: [
        {
          cardId: 'statter-incident',
          card: {
            header: {
              title: payload.monitorName,
              subtitle: `${severityLabel(payload.severity)} · ${payload.environment}`,
            },
            sections: [
              { widgets: [{ textParagraph: { text: `<b>${escapeHtml(payload.summary)}</b>` } }] },
              { header: 'Details', widgets },
            ],
          },
        },
      ],
    };
  }

  /** The monitor URL is worth a real link; everything else is plain text. */
  private renderValue(label: string, value: string): string {
    const escaped = escapeHtml(value);
    return label === 'URL' ? `<a href="${escaped}">${escaped}</a>` : escaped;
  }
}
