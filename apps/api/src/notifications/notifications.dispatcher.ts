import { Injectable, Logger } from '@nestjs/common';
import {
  IncidentEventType,
  IncidentOrm,
  MonitorOrm,
  NotificationChannel,
  NotificationOrm,
} from '@statter/database';
import { IncidentEventService } from '../incident/incident-event.service';
import { INotificationProvider } from './providers/notification-provider.interface';
import { EmailNotificationProvider } from './providers/email.notification-provider';
import { TelegramNotificationProvider } from './providers/telegram.notification-provider';
import { SlackNotificationProvider } from './providers/slack.notification-provider';
import { DiscordNotificationProvider } from './providers/discord.notification-provider';
import { TeamsNotificationProvider } from './providers/teams.notification-provider';
import { GoogleChatNotificationProvider } from './providers/google-chat.notification-provider';
import { MattermostNotificationProvider } from './providers/mattermost.notification-provider';
import { RocketChatNotificationProvider } from './providers/rocketchat.notification-provider';
import { ZulipNotificationProvider } from './providers/zulip.notification-provider';
import { WebhookNotificationProvider } from './providers/webhook.notification-provider';
import { SmsNotificationProvider } from './providers/sms.notification-provider';
import { PagerDutyNotificationProvider } from './providers/pagerduty.notification-provider';
import { OpsgenieNotificationProvider } from './providers/opsgenie.notification-provider';
import { SplunkOnCallNotificationProvider } from './providers/splunk-oncall.notification-provider';
import { SquadcastNotificationProvider } from './providers/squadcast.notification-provider';
import { RootlyNotificationProvider } from './providers/rootly.notification-provider';
import { NotificationsService } from './services/notifications.service';
import { NotificationRuleService } from './services/notification-rule.service';
import { isSilencedByQuietHours } from './helpers/quiet-hours';
import { isNotificationRoutingRule, selectMatchingRules } from './helpers/match-rule';
import { NotificationDeliveryResult, NotificationPayload } from './types/notification.types';

@Injectable()
export class NotificationsDispatcher {
  private readonly logger = new Logger(NotificationsDispatcher.name);
  private readonly providers: Map<NotificationChannel, INotificationProvider>;

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly notificationRuleService: NotificationRuleService,
    private readonly incidentEventService: IncidentEventService,
    emailProvider: EmailNotificationProvider,
    telegramProvider: TelegramNotificationProvider,
    slackProvider: SlackNotificationProvider,
    discordProvider: DiscordNotificationProvider,
    teamsProvider: TeamsNotificationProvider,
    googleChatProvider: GoogleChatNotificationProvider,
    mattermostProvider: MattermostNotificationProvider,
    rocketChatProvider: RocketChatNotificationProvider,
    zulipProvider: ZulipNotificationProvider,
    webhookProvider: WebhookNotificationProvider,
    smsProvider: SmsNotificationProvider,
    pagerDutyProvider: PagerDutyNotificationProvider,
    opsgenieProvider: OpsgenieNotificationProvider,
    splunkOnCallProvider: SplunkOnCallNotificationProvider,
    squadcastProvider: SquadcastNotificationProvider,
    rootlyProvider: RootlyNotificationProvider
  ) {
    this.providers = new Map<NotificationChannel, INotificationProvider>([
      [NotificationChannel.EMAIL, emailProvider],
      [NotificationChannel.TELEGRAM, telegramProvider],
      [NotificationChannel.SLACK, slackProvider],
      [NotificationChannel.DISCORD, discordProvider],
      [NotificationChannel.TEAMS, teamsProvider],
      [NotificationChannel.GOOGLE_CHAT, googleChatProvider],
      [NotificationChannel.MATTERMOST, mattermostProvider],
      [NotificationChannel.ROCKETCHAT, rocketChatProvider],
      [NotificationChannel.ZULIP, zulipProvider],
      [NotificationChannel.WEBHOOK, webhookProvider],
      [NotificationChannel.SMS, smsProvider],
      [NotificationChannel.PAGERDUTY, pagerDutyProvider],
      [NotificationChannel.OPSGENIE, opsgenieProvider],
      [NotificationChannel.SPLUNK_ONCALL, splunkOnCallProvider],
      [NotificationChannel.SQUADCAST, squadcastProvider],
      [NotificationChannel.ROOTLY, rootlyProvider],
    ]);
  }

  /**
   * Routes one incident event to the destinations that asked for it.
   *
   * Rules decide where it goes; without any, every enabled destination is used,
   * which keeps workspaces that never configured routing working exactly as
   * they did before.
   */
  async dispatchIncident(params: {
    incident: IncidentOrm;
    monitor: MonitorOrm;
    payload: NotificationPayload;
  }): Promise<NotificationDeliveryResult[]> {
    const { incident, monitor, payload } = params;

    const rules = await this.notificationRuleService.findAllByWorkspaceId(incident.workspaceId);
    const matched = selectMatchingRules(rules.filter(isNotificationRoutingRule), incident, {
      environment: monitor.environment,
      tags: payload.tags,
    });

    const targets = matched.length
      ? await this.notificationsService.findEnabledByIds(incident.workspaceId, [
          ...new Set(matched.flatMap((rule) => rule.notificationIds)),
        ])
      : await this.notificationsService.findEnabledByWorkspaceId(incident.workspaceId);

    if (targets.length === 0) {
      this.logger.debug(`No destinations for incident=${incident.id}`);
      return [];
    }

    return this.deliver(targets, payload, incident.id);
  }

  async deliver(
    notifications: NotificationOrm[],
    payload: NotificationPayload,
    incidentId: string | null
  ): Promise<NotificationDeliveryResult[]> {
    const now = new Date();

    const isSilenced = (notification: NotificationOrm) =>
      payload.variant !== 'resolved' &&
      isSilencedByQuietHours(notification.quietHours, payload.severity, now);

    const results = await Promise.all(
      notifications.map((notification) => {
        if (!isSilenced(notification)) return this.sendOne(notification, payload);

        this.logger.debug(
          `Held back ${notification.channel} destination ${notification.id} — quiet hours`
        );

        return Promise.resolve<NotificationDeliveryResult>({
          notificationId: notification.id,
          channel: notification.channel,
          ok: false,
          suppressed: true,
          error: 'Held back by quiet hours',
          durationMs: 0,
        });
      })
    );

    if (incidentId && results.length > 0) {
      await this.recordDeliveries(incidentId, payload, results);
    }

    return results;
  }

  async sendTest(
    notification: NotificationOrm,
    payload: NotificationPayload
  ): Promise<NotificationDeliveryResult> {
    return this.sendOne(notification, payload);
  }

  private async sendOne(
    notification: NotificationOrm,
    payload: NotificationPayload
  ): Promise<NotificationDeliveryResult> {
    const startedAt = Date.now();
    const provider = this.providers.get(notification.channel);

    if (!provider) {
      this.logger.warn(`No provider for channel: ${notification.channel}`);
      return {
        notificationId: notification.id,
        channel: notification.channel,
        ok: false,
        error: `No provider for channel ${notification.channel}`,
        durationMs: 0,
      };
    }

    try {
      await provider.send(payload, notification.config);
      return {
        notificationId: notification.id,
        channel: notification.channel,
        ok: true,
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to dispatch via ${notification.channel}: ${message}`);

      return {
        notificationId: notification.id,
        channel: notification.channel,
        ok: false,
        error: message,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  private async recordDeliveries(
    incidentId: string,
    payload: NotificationPayload,
    results: NotificationDeliveryResult[]
  ): Promise<void> {
    const delivered = results.filter((result) => result.ok);
    const suppressed = results.filter((result) => result.suppressed);
    const failed = results.filter((result) => !result.ok && !result.suppressed);

    const parts = [`Notified ${delivered.length} destination(s)`];
    if (delivered.length > 0) {
      parts.push(`via ${[...new Set(delivered.map((result) => result.channel))].join(', ')}`);
    }
    if (suppressed.length > 0) {
      parts.push(`— ${suppressed.length} held back by quiet hours`);
    }
    if (failed.length > 0) {
      parts.push(`— ${failed.length} failed`);
    }

    await this.incidentEventService.record({
      incidentId,
      type: IncidentEventType.NOTIFIED,
      message: parts.join(' '),
      metadata: { variant: payload.variant, results },
    });
  }
}
