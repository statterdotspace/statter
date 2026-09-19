import type {
  CreateNotificationRulePayload,
  NotificationRule,
  UpdateNotificationRulePayload,
} from '@/entities/notification-rule';
import type { NotificationDeliveryResult } from '@/entities/notification';
import { apiClient } from './api-client';

const notificationRuleApi = {
  async list(): Promise<NotificationRule[]> {
    const response = await apiClient.get<NotificationRule[]>('/notification-rules');
    return response.data;
  },

  async create(payload: CreateNotificationRulePayload): Promise<NotificationRule> {
    const response = await apiClient.post<NotificationRule>('/notification-rules', payload);
    return response.data;
  },

  async update(id: string, payload: UpdateNotificationRulePayload): Promise<NotificationRule> {
    const response = await apiClient.patch<NotificationRule>(`/notification-rules/${id}`, payload);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/notification-rules/${id}`);
  },

  /**
   * Pushes a clearly-labelled sample incident through the rule's real
   * destinations, so an actual outage is not what tests the wiring.
   */
  async test(id: string): Promise<{ sent: number; results: NotificationDeliveryResult[] }> {
    const response = await apiClient.post<{
      sent: number;
      results: NotificationDeliveryResult[];
    }>(`/notification-rules/${id}/test`);
    return response.data;
  },
};

export { notificationRuleApi };
