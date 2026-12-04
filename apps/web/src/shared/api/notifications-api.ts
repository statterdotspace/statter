import { axiosWithToken } from './api-client';
import type {
  CreateNotificationPayload,
  NotificationChannelCapabilities,
  UpdateNotificationPayload,
  NotificationConfig,
  NotificationDeliveryResult,
} from '@/entities';

export const notificationsApi = {
  list(): Promise<NotificationConfig[]> {
    return axiosWithToken.get('/notifications').then((r) => r.data);
  },

  create(payload: CreateNotificationPayload): Promise<NotificationConfig> {
    return axiosWithToken.post('/notifications', payload).then((r) => r.data);
  },

  update(id: string, payload: UpdateNotificationPayload): Promise<NotificationConfig> {
    return axiosWithToken.patch(`/notifications/${id}`, payload).then((r) => r.data);
  },

  delete(id: string): Promise<{ success: boolean }> {
    return axiosWithToken.delete(`/notifications/${id}`).then((r) => r.data);
  },

  /** Sends a clearly-labelled sample through this one destination. */
  test(id: string): Promise<NotificationDeliveryResult> {
    return axiosWithToken.post(`/notifications/${id}/test`).then((r) => r.data);
  },

  /** What the workspace's plan allows when picking a channel. */
  channelCapabilities(): Promise<NotificationChannelCapabilities> {
    return axiosWithToken.get('/notifications/channels/capabilities').then((r) => r.data);
  },

  getTelegramConnectLink(): Promise<{ url: string }> {
    return axiosWithToken.get('/notifications/telegram/connect-link').then((r) => r.data);
  },

  getSlackOAuthUrl(): Promise<{ url: string }> {
    return axiosWithToken.get('/notifications/slack/oauth-url').then((r) => r.data);
  },
};
