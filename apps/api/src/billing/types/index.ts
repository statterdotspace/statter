import { WorkspacePlan } from '@statter/database';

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
