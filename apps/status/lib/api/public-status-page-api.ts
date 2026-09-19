import type {
  StatusPageAccessInfo,
  StatusPageSnapshot,
  SubscribePayload,
} from '@/lib/status-page';
import { apiDefault } from './api-client';

/**
 * Public status page endpoints. These use the workspace-free client on purpose:
 * a visitor has no session and no workspace, and sending a stale `x-workspace-id`
 * from a signed-in operator's cookie would be meaningless here.
 */
const publicStatusPageApi = {
  async getAccess(slug: string): Promise<StatusPageAccessInfo> {
    const response = await apiDefault.get<StatusPageAccessInfo>(
      `/public/status-pages/${slug}/access`
    );
    return response.data;
  },

  async getSnapshot(slug: string): Promise<StatusPageSnapshot> {
    const response = await apiDefault.get<StatusPageSnapshot>(`/public/status-pages/${slug}`);
    return response.data;
  },

  async unlock(slug: string, password: string): Promise<void> {
    await apiDefault.post(`/public/status-pages/${slug}/unlock`, { password });
  },

  async subscribe(
    slug: string,
    payload: SubscribePayload
  ): Promise<{ status: 'pending_confirmation' | 'confirmed' }> {
    const response = await apiDefault.post<{ status: 'pending_confirmation' | 'confirmed' }>(
      `/public/status-pages/${slug}/subscribe`,
      payload
    );
    return response.data;
  },

  async confirmSubscription(token: string): Promise<void> {
    await apiDefault.post('/public/status-pages/subscriptions/confirm', { token });
  },

  async unsubscribe(token: string): Promise<void> {
    await apiDefault.post('/public/status-pages/subscriptions/unsubscribe', { token });
  },
};

export { publicStatusPageApi };
