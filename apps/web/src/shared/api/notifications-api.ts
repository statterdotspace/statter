import { axiosWithToken } from './api-client';
import type {
  CreateNotificationPayload,
  UpdateNotificationPayload,
  NotificationConfig,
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

  getTelegramConnectLink(): Promise<{ url: string }> {
    return axiosWithToken.get('/notifications/telegram/connect-link').then((r) => r.data);
  },

  getSlackOAuthUrl(): Promise<{ url: string }> {
    return axiosWithToken.get('/notifications/slack/oauth-url').then((r) => r.data);
  },
};
