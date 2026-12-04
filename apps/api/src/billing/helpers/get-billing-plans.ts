import { WorkspacePlan } from '@statter/database';
import { BillingPlan } from '../types';
import { PLAN_LIMITS } from '../constants/limits.constants';
import { STATUS_PAGE_CAPABILITIES } from '../constants/status-page-capabilities.constant';

export const getBillingPlans = (): BillingPlan[] => [
  {
    plan: WorkspacePlan.FREE,
    name: 'Free',
    priceMonthly: 0,
    currency: 'USD',
    paddlePriceId: null,
    features: [
      '5 monitors',
      'Checks every 5 minutes',
      '30 days of history',
      'Email notifications',
      'SSL expiry alerts',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.FREE],
    statusPage: STATUS_PAGE_CAPABILITIES[WorkspacePlan.FREE],
  },
  {
    plan: WorkspacePlan.PREMIUM,
    name: 'Premium',
    priceMonthly: 10,
    currency: 'USD',
    paddlePriceId: process.env?.['PADDLE_PRICE_ID_PREMIUM'] || null,
    features: [
      '50 monitors',
      'Checks every minute',
      '90 days of history',
      'Email, Slack, Telegram & team chat notifications',
      'Status page with component groups and email subscribers',
      'Up to 5 team members',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.PREMIUM],
    statusPage: STATUS_PAGE_CAPABILITIES[WorkspacePlan.PREMIUM],
  },
  {
    plan: WorkspacePlan.BUSINESS,
    name: 'Business',
    priceMonthly: 30,
    currency: 'USD',
    paddlePriceId: process.env?.['PADDLE_PRICE_ID_BUSINESS'] || null,
    features: [
      '200 monitors',
      'Checks every 30 seconds',
      '1 year of history',
      'Multi-region monitoring',
      'Up to 5 status pages on custom domains with managed TLS',
      'Password-protected or IP-restricted pages, badges and embeds',
      'Unlimited team members',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.BUSINESS],
    statusPage: STATUS_PAGE_CAPABILITIES[WorkspacePlan.BUSINESS],
  },
  {
    plan: WorkspacePlan.ENTERPRISE,
    name: 'Enterprise',
    priceMonthly: 100,
    currency: 'USD',
    paddlePriceId: process.env?.['PADDLE_PRICE_ID_ENTERPRISE'] || null,
    features: [
      'Unlimited monitors and history',
      'Unlimited white-label status pages',
      'Custom logo, colours, favicon and CSS',
      'Statter branding removed',
      'Dedicated infrastructure and 24/7 support',
    ],
    limits: PLAN_LIMITS[WorkspacePlan.ENTERPRISE],
    statusPage: STATUS_PAGE_CAPABILITIES[WorkspacePlan.ENTERPRISE],
  },
];
