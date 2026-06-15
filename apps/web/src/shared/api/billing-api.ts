import type { BillingPlan, Subscription } from '@/entities/billing';
import { apiClient } from './api-client';

const billingApi = {
  async getPlans(): Promise<BillingPlan[]> {
    const response = await apiClient.get<BillingPlan[]>('/billing/plans');
    return response.data;
  },

  async getSubscription(): Promise<Subscription> {
    const response = await apiClient.get<Subscription>('/billing/subscription');
    return response.data;
  },

  async createPortalSession(): Promise<{ url: string }> {
    const response = await apiClient.post<{ url: string }>('/billing/portal-session');
    return response.data;
  },

  async cancelSubscription(): Promise<Subscription> {
    const response = await apiClient.post<Subscription>('/billing/cancel');
    return response.data;
  },
};

export { billingApi };
