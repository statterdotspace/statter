import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import {
  MaintenanceWindowOrm,
  StatusPageIncidentOrm,
  StatusPageIncidentUpdateOrm,
  StatusPageOrm,
  StatusPageSubscriberChannel,
  StatusPageSubscriberOrm,
} from '@statter/database';
import { firstValueFrom } from 'rxjs';
import { MailerService } from '../../core/modules/mailer/mailer.service';
import { buildPublicStatusPageUrl } from '../helpers/build-public-url';
import { StatusPageSubscriberService } from './status-page-subscriber.service';

/** A message rendered once and then adapted per channel. */
interface SubscriberMessage {
  subject: string;
  /** Plain-text body, used verbatim by Telegram and as the email fallback. */
  text: string;
  html: string;
  url: string;
}

/**
 * Delivers status page announcements to confirmed subscribers.
 *
 * Failures are logged and swallowed per subscriber: one dead Slack webhook must
 * never stop the rest of an outage notification from going out.
 */
@Injectable()
export class StatusPageNotifierService {
  private readonly logger = new Logger(StatusPageNotifierService.name);

  constructor(
    private readonly subscriberService: StatusPageSubscriberService,
    private readonly mailerService: MailerService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {}

  async notifyIncidentUpdate(
    statusPage: StatusPageOrm,
    incident: StatusPageIncidentOrm,
    update: StatusPageIncidentUpdateOrm
  ): Promise<void> {
    const url = this.pageUrl(statusPage);
    const stage = update.status.toUpperCase();

    const message: SubscriberMessage = {
      subject: `[${statusPage.name}] ${incident.title} — ${stage}`,
      text: [
        `${incident.title} — ${stage}`,
        '',
        update.body,
        '',
        `Impact: ${incident.impact}`,
        `Status page: ${url}`,
      ].join('\n'),
      html: [
        `<h2>${escapeHtml(incident.title)}</h2>`,
        `<p><strong>${escapeHtml(stage)}</strong> · impact: ${escapeHtml(incident.impact)}</p>`,
        `<p>${escapeHtml(update.body).replace(/\n/g, '<br />')}</p>`,
        `<p><a href="${url}">View the status page</a></p>`,
      ].join(''),
      url,
    };

    // Component-scoped subscribers only hear about incidents touching their
    // components; incidents with no components named go to everyone.
    const affected = new Set((incident.components ?? []).map((component) => component.id));
    await this.dispatch(statusPage, message, (subscriber) =>
      this.isInterested(subscriber, affected)
    );
  }

  async notifyMaintenanceScheduled(
    statusPage: StatusPageOrm,
    window: MaintenanceWindowOrm
  ): Promise<void> {
    const url = this.pageUrl(statusPage);
    const starts = window.startsAt.toISOString();

    const message: SubscriberMessage = {
      subject: `[${statusPage.name}] Scheduled maintenance: ${window.name}`,
      text: [
        `Scheduled maintenance: ${window.name}`,
        '',
        window.description ?? '',
        '',
        `Starts: ${starts}`,
        `Status page: ${url}`,
      ].join('\n'),
      html: [
        `<h2>${escapeHtml(window.name)}</h2>`,
        `<p>Scheduled maintenance starting <strong>${escapeHtml(starts)}</strong>.</p>`,
        window.description ? `<p>${escapeHtml(window.description)}</p>` : '',
        `<p><a href="${url}">View the status page</a></p>`,
      ].join(''),
      url,
    };

    await this.dispatch(statusPage, message, () => true);
  }

  /** Confirmation email a new subscriber must click before they hear from us. */
  async sendConfirmation(
    statusPage: StatusPageOrm,
    subscriber: StatusPageSubscriberOrm
  ): Promise<void> {
    if (subscriber.channel !== StatusPageSubscriberChannel.EMAIL) return;

    const confirmUrl = `${this.pageUrl(statusPage)}/subscribe/confirm?token=${subscriber.confirmationToken}`;

    await this.mailerService.send({
      to: subscriber.target,
      subject: `Confirm your subscription to ${statusPage.name}`,
      html: [
        `<h2>Confirm your subscription</h2>`,
        `<p>You asked to receive status updates for <strong>${escapeHtml(statusPage.name)}</strong>.</p>`,
        `<p><a href="${confirmUrl}">Confirm subscription</a></p>`,
        `<p>If this wasn't you, ignore this email — nothing will be sent.</p>`,
      ].join(''),
      text: `Confirm your subscription to ${statusPage.name}: ${confirmUrl}`,
    });
  }

  private isInterested(
    subscriber: StatusPageSubscriberOrm,
    affectedComponentIds: Set<string>
  ): boolean {
    if (!subscriber.componentIds?.length) return true;
    if (affectedComponentIds.size === 0) return true;
    return subscriber.componentIds.some((id) => affectedComponentIds.has(id));
  }

  private async dispatch(
    statusPage: StatusPageOrm,
    message: SubscriberMessage,
    filter: (subscriber: StatusPageSubscriberOrm) => boolean
  ): Promise<void> {
    const subscribers = (
      await this.subscriberService.findConfirmedByPageId(statusPage.id)
    ).filter(filter);

    if (!subscribers.length) return;

    const results = await Promise.allSettled(
      subscribers.map((subscriber) => this.send(subscriber, message))
    );

    const failed = results.filter((result) => result.status === 'rejected').length;
    this.logger.log(
      `Status page ${statusPage.id}: notified ${subscribers.length - failed}/${subscribers.length} subscriber(s)`
    );
  }

  private async send(
    subscriber: StatusPageSubscriberOrm,
    message: SubscriberMessage
  ): Promise<void> {
    try {
      switch (subscriber.channel) {
        case StatusPageSubscriberChannel.EMAIL:
          await this.sendEmail(subscriber, message);
          break;
        case StatusPageSubscriberChannel.SLACK:
          await this.sendSlack(subscriber, message);
          break;
        case StatusPageSubscriberChannel.TELEGRAM:
          await this.sendTelegram(subscriber, message);
          break;
      }
    } catch (error) {
      this.logger.error(
        `Failed to notify subscriber ${subscriber.id} via ${subscriber.channel}`,
        error
      );
    }
  }

  private async sendEmail(
    subscriber: StatusPageSubscriberOrm,
    message: SubscriberMessage
  ): Promise<void> {
    const unsubscribeUrl = `${message.url}/subscribe/unsubscribe?token=${subscriber.unsubscribeToken}`;

    await this.mailerService.send({
      to: subscriber.target,
      subject: message.subject,
      html: `${message.html}<hr /><p><a href="${unsubscribeUrl}">Unsubscribe</a></p>`,
      text: `${message.text}\n\nUnsubscribe: ${unsubscribeUrl}`,
    });
  }

  private async sendSlack(
    subscriber: StatusPageSubscriberOrm,
    message: SubscriberMessage
  ): Promise<void> {
    await firstValueFrom(
      this.httpService.post(subscriber.target, {
        blocks: [
          {
            type: 'header',
            text: { type: 'plain_text', text: message.subject.slice(0, 150) },
          },
          {
            type: 'section',
            text: { type: 'mrkdwn', text: message.text },
          },
          {
            type: 'section',
            text: { type: 'mrkdwn', text: `<${message.url}|Open the status page>` },
          },
        ],
      })
    );
  }

  private async sendTelegram(
    subscriber: StatusPageSubscriberOrm,
    message: SubscriberMessage
  ): Promise<void> {
    const botToken = this.configService.get<string>('telegram.botToken');

    if (!botToken) {
      this.logger.warn('Telegram subscriber skipped — TELEGRAM_BOT_TOKEN is not configured');
      return;
    }

    await firstValueFrom(
      this.httpService.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        chat_id: subscriber.target,
        text: `${message.text}`,
        disable_web_page_preview: true,
      })
    );
  }

  private pageUrl(statusPage: StatusPageOrm): string {
    return buildPublicStatusPageUrl(
      statusPage,
      this.configService.get<string>('statusPage.publicBaseUrl') ?? 'http://localhost:3000'
    );
  }
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
