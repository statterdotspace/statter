import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { NotificationChannel } from '@statter/database';
import { INotificationProvider } from './notification-provider.interface';
import { NotificationPayload, TelegramNotificationConfig } from '../types/notification.types';
import {
  escapeHtml,
  notificationFacts,
  notificationHeadline,
} from '../helpers/render-notification';

@Injectable()
export class TelegramNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.TELEGRAM;

  constructor(private readonly httpService: HttpService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { botToken, chatId } = config as unknown as TelegramNotificationConfig;
    if (!botToken || !chatId) throw new Error('Telegram bot token or chat id is not configured');

    // Delivery failures propagate: the dispatcher records every attempt on the
    // incident timeline, and a silently swallowed error would look like a send.
    await firstValueFrom(
      this.httpService.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        chat_id: chatId,
        text: this.buildMessage(payload),
        parse_mode: 'HTML',
      })
    );
  }

  private buildMessage(payload: NotificationPayload): string {
    const lines = [
      `<b>${escapeHtml(notificationHeadline(payload))}</b>`,
      escapeHtml(payload.summary),
      '',
      ...notificationFacts(payload).map(
        ([label, value]) => `<b>${escapeHtml(label)}:</b> ${escapeHtml(value)}`
      ),
    ];

    return lines.join('\n');
  }
}
