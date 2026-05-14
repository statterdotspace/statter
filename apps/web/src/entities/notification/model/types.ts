export type NotificationChannel = 'email' | 'telegram' | 'slack';

export interface NotificationConfig {
  id: string;
  workspaceId: string;
  channel: NotificationChannel;
  config: Record<string, unknown>;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationPayload {
  channel: NotificationChannel;
  config: Record<string, unknown>;
  enabled?: boolean;
}

export interface UpdateNotificationPayload {
  config?: Record<string, unknown>;
  enabled?: boolean;
}
