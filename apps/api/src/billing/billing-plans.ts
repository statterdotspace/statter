import { ConfigService } from '@nestjs/config';
import { WorkspacePlan } from '@statter/database';

export interface PlanLimits {
  maxMembers: number;
  maxProjects: number;
  maxMonitors: number;
  minIntervalSeconds: number;
}

export const PLAN_LIMITS: Record<WorkspacePlan, PlanLimits> = {
  [WorkspacePlan.FREE]: {
    maxMembers: 1,
    maxProjects: 3,
    maxMonitors: 10,
    minIntervalSeconds: 300,
  },
  [WorkspacePlan.PRO]: {
    maxMembers: 10,
    maxProjects: 25,
    maxMonitors: 50,
    minIntervalSeconds: 60,
  },
  [WorkspacePlan.ENTERPRISE]: {
    maxMembers: 50,
    maxProjects: 100,
    maxMonitors: 250,
    minIntervalSeconds: 30,
  },
};

export interface BillingPlan {
  plan: WorkspacePlan;
  name: string;
  priceMonthly: number;
  currency: string;
  paddlePriceId: string | null;
  features: string[];
  limits: PlanLimits;
}

export const getBillingPlans = (configService: ConfigService): BillingPlan[] => [
  {
    plan: WorkspacePlan.FREE,
    name: 'Free',
    priceMonthly: 0,
    currency: 'USD',
    paddlePriceId: null,
    features: ['Email notifications', '1 workspace member', 'Basic uptime monitoring'],
    limits: PLAN_LIMITS[WorkspacePlan.FREE],
  },
  {
    plan: WorkspacePlan.PRO,
    name: 'Pro',
    priceMonthly: 9,
    currency: 'USD',
    paddlePriceId: configService.get<string>('paddle.priceIds.pro') || null,
    features: [
      'Email, Telegram & Slack notifications',
      'Up to 10 workspace members',
      'Checks every 60 seconds',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.PRO],
  },
  {
    plan: WorkspacePlan.ENTERPRISE,
    name: 'Business',
    priceMonthly: 29,
    currency: 'USD',
    paddlePriceId: configService.get<string>('paddle.priceIds.business') || null,
    features: [
      'Email, Telegram & Slack notifications',
      'Up to 50 workspace members',
      'Checks every 30 seconds',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.ENTERPRISE],
  },
];

export const getPlanByPriceId = (
  priceId: string,
  configService: ConfigService
): WorkspacePlan | null => {
  const plans = getBillingPlans(configService);
  const match = plans.find((plan) => plan.paddlePriceId === priceId);
  return match?.plan ?? null;
};
