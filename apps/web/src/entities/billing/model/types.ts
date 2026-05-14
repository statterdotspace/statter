import type { WorkspacePlan } from '@/entities/workspace';

export interface PlanLimits {
  maxMembers: number;
  maxProjects: number;
  maxMonitors: number;
  minIntervalSeconds: number;
}

export interface BillingPlan {
  plan: WorkspacePlan;
  name: string;
  priceMonthly: number;
  currency: string;
  paddlePriceId: string | null;
  features: string[];
  limits: PlanLimits;
}

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'paused' | 'canceled';

export interface Subscription {
  plan: WorkspacePlan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasPaymentMethod: boolean;
}
