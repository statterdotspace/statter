import { WorkspacePlan } from '@statter/database';
import { BillingPlan } from '@/billing/types';
import { PLAN_LIMITS } from '@/billing/constants/limits.constants';

export const getBillingPlans = (): BillingPlan[] => [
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
    paddlePriceId: process.env?.PADDLE_PRICE_ID_PRO || null,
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
    paddlePriceId: process.env?.PADDLE_PRICE_ID_BUSINESS || null,
    features: [
      'Email, Telegram & Slack notifications',
      'Up to 50 workspace members',
      'Checks every 30 seconds',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.ENTERPRISE],
  },
];
