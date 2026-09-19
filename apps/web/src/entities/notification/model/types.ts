import type { IncidentSeverity } from '@/entities/incident';

export type NotificationChannel =
  | 'email'
  | 'telegram'
  | 'slack'
  | 'discord'
  | 'teams'
  | 'webhook'
  | 'sms'
  | 'pagerduty'
  | 'opsgenie';

/**
 * When a destination is allowed to stay silent. The window may wrap past
 * midnight; anything at or above `minSeverity` rings through regardless.
 */
export interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
  minSeverity: IncidentSeverity;
}

export interface NotificationConfig {
  id: string;
  workspaceId: string;
  channel: NotificationChannel;
  /** Label shown in routing rules, e.g. "#payments-oncall". */
  name: string | null;
  config: Record<string, unknown>;
  enabled: boolean;
  quietHours: QuietHours | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationPayload {
  channel: NotificationChannel;
  name?: string;
  config: Record<string, unknown>;
  enabled?: boolean;
  quietHours?: QuietHours;
}

export interface UpdateNotificationPayload {
  name?: string;
  config?: Record<string, unknown>;
  enabled?: boolean;
  quietHours?: QuietHours | null;
}

/** Outcome of one delivery attempt, as returned by the test actions. */
export interface NotificationDeliveryResult {
  notificationId: string;
  channel: string;
  ok: boolean;
  /** Nothing was sent because the destination is inside its quiet hours. */
  suppressed?: boolean;
  error?: string;
  durationMs: number;
}
