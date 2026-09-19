import { Injectable } from '@nestjs/common';
import { NotificationChannel } from '@statter/database';
import { MailerService } from '../../core/modules/mailer/mailer.service';
import { INotificationProvider } from './notification-provider.interface';
import { EmailNotificationConfig, NotificationPayload } from '../types/notification.types';
import {
  escapeHtml,
  notificationFacts,
  notificationHeadline,
  severityLabel,
} from '../helpers/render-notification';

@Injectable()
export class EmailNotificationProvider implements INotificationProvider {
  readonly channel = NotificationChannel.EMAIL;

  constructor(private readonly mailerService: MailerService) {}

  async send(payload: NotificationPayload, config: Record<string, unknown>): Promise<void> {
    const { email } = config as unknown as EmailNotificationConfig;
    if (!email) throw new Error('Email destination is not configured');

    await this.mailerService.send({
      to: email,
      subject: this.buildSubject(payload),
      html: this.buildHtml(payload),
      text: this.buildText(payload),
    });
  }

  /**
   * The subject line is what gets read on a phone, so it carries the state and
   * the severity rather than a generic "Monitor Alert".
   */
  private buildSubject(payload: NotificationPayload): string {
    const prefix = payload.variant === 'resolved' ? 'Resolved' : severityLabel(payload.severity);
    return `[Statter ${prefix}] ${payload.monitorName}`;
  }

  private buildHtml(payload: NotificationPayload): string {
    const rows = notificationFacts(payload)
      .map(
        ([label, value]) =>
          `<tr><td style="padding:4px 12px 4px 0;color:#666">${escapeHtml(label)}</td>` +
          `<td style="padding:4px 0">${escapeHtml(value)}</td></tr>`
      )
      .join('');

    return `
      <h2>${escapeHtml(notificationHeadline(payload))}</h2>
      <p>${escapeHtml(payload.summary)}</p>
      <table style="border-collapse:collapse;font-family:system-ui,sans-serif;font-size:14px">
        ${rows}
      </table>
    `.trim();
  }

  private buildText(payload: NotificationPayload): string {
    return [
      notificationHeadline(payload),
      payload.summary,
      '',
      ...notificationFacts(payload).map(([label, value]) => `${label}: ${value}`),
    ].join('\n');
  }
}
