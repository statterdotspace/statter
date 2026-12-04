import { CheckStatus, IncidentSeverity, IncidentTrigger, QuietHours } from '@statter/database';

/** Which moment in an incident's life the notification is about. */
export type NotificationVariant = 'opened' | 'escalated' | 'acknowledged' | 'resolved' | 'test';

/**
 * What every provider receives. Built once per incident event rather than per
 * failed check — an alert nobody reads is worse than no alert, and the fastest
 * way to get there is sending one every thirty seconds.
 */
export interface NotificationPayload {
  variant: NotificationVariant;

  incidentId: string;
  severity: IncidentSeverity;
  trigger: IncidentTrigger;
  summary: string;

  monitorId: string;
  monitorName: string;
  monitorUrl: string;
  environment: string;
  tags: string[];

  workspaceId: string;
  /**
   * Where the failure was seen: the regions that confirmed it, falling back to
   * the regions the monitor is watched from. Rendered as a plain list.
   */
  region: string;
  status: CheckStatus;
  statusCode: number | null;
  latencyMs: number | null;
  errorMessage: string | null;
  checkedAt: Date;

  /** Set on `resolved`. */
  durationSeconds?: number;
  /** Set on `escalated` — which rung of the ladder this is. */
  escalationTier?: number;
  /** Set on `acknowledged`. */
  acknowledgedBy?: string;
}

/** Outcome of one delivery attempt, recorded on the incident timeline. */
export interface NotificationDeliveryResult {
  notificationId: string;
  channel: string;
  ok: boolean;
  /**
   * True when nothing was sent because the destination is inside its quiet
   * hours. Distinct from a failure: the alert was withheld deliberately, and
   * "why didn't Slack fire?" is a question the timeline should answer.
   */
  suppressed?: boolean;
  error?: string;
  durationMs: number;
}

export interface EmailNotificationConfig {
  email: string;
}

export interface TelegramNotificationConfig {
  botToken: string;
  chatId: string;
}

export interface SlackNotificationConfig {
  webhookUrl: string;
}

export interface DiscordNotificationConfig {
  webhookUrl: string;
}

export interface TeamsNotificationConfig {
  webhookUrl: string;
}

export interface GoogleChatNotificationConfig {
  /** Space webhook URL — it already carries its own `key` and `token` params. */
  webhookUrl: string;
}

export interface MattermostNotificationConfig {
  /** Incoming webhook URL, e.g. https://chat.example.com/hooks/xxx. */
  webhookUrl: string;
  /** Overrides the channel the webhook was created against, by name. */
  channel?: string;
}

export interface RocketChatNotificationConfig {
  /** Incoming webhook URL, e.g. https://chat.example.com/hooks/<id>/<token>. */
  webhookUrl: string;
  /** Overrides the integration's channel — `#channel` or `@user`. */
  channel?: string;
}

export interface ZulipNotificationConfig {
  /** Realm base URL, e.g. https://example.zulipchat.com. */
  realmUrl: string;
  /** Bot email — the username half of the HTTP Basic credentials. */
  botEmail: string;
  apiKey: string;
  /** Channel (stream) name messages are posted to. */
  channel: string;
  /** Topic within the channel; defaults to `Statter alerts`. */
  topic?: string;
}

export interface WebhookNotificationConfig {
  url: string;
  /** Shared secret for the X-Statter-Signature HMAC over the raw body. */
  signingSecret?: string;
}

export interface SmsNotificationConfig {
  /** E.164 destination. */
  to: string;
  accountSid?: string;
  authToken?: string;
  from?: string;
}

export interface PagerDutyNotificationConfig {
  /** Events API v2 routing key. */
  routingKey: string;
}

export interface SplunkOnCallNotificationConfig {
  /**
   * The REST endpoint's destination URL, routing key included — Splunk On-Call
   * hands it out with the key as the last path segment.
   */
  restUrl: string;
}

export interface SquadcastNotificationConfig {
  /** Incident Webhook URL for one Squadcast service. */
  webhookUrl: string;
}

export interface RootlyNotificationConfig {
  /** Generic webhook alert source URL. */
  webhookUrl: string;
  /** Bearer secret, unless the URL already carries `?secret=`. */
  authToken?: string;
}

export interface OpsgenieNotificationConfig {
  apiKey: string;
  /** `eu` for the European instance, anything else uses the US endpoint. */
  region?: string;
}

export type { QuietHours };
