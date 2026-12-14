import type { DeploymentMode } from './deployment';

export type PlanId = 'free' | 'premium' | 'business' | 'enterprise';

export const PLAN_HISTORY_DAYS: Record<PlanId, number> = {
  free: 30,
  premium: 90,
  business: 365,
  enterprise: 3650,
};

export const ENTITLING_SUBSCRIPTION_STATUSES: readonly string[] = [
  'active',
  'trialing',
  'past_due',
];

const isPlanId = (value: string | null | undefined): value is PlanId =>
  value === 'free' || value === 'premium' || value === 'business' || value === 'enterprise';

export const resolveEffectivePlanId = (
  subscription: { plan?: string | null; status?: string | null } | null | undefined
): PlanId => {
  if (!subscription) return 'free';
  if (!ENTITLING_SUBSCRIPTION_STATUSES.includes(subscription.status ?? '')) return 'free';

  return isPlanId(subscription.plan) ? subscription.plan : 'free';
};

export const resolvePlanHistoryDays = (
  subscription: { plan?: string | null; status?: string | null } | null | undefined
): number => PLAN_HISTORY_DAYS[resolveEffectivePlanId(subscription)];

const COMMUNITY_HISTORY_DAYS = 30;
const ENTERPRISE_HISTORY_DAYS_DEFAULT = 365;
const ENTERPRISE_HISTORY_DAYS_MAX = 3650;

export const resolveHistoryDays = (params: {
  mode: DeploymentMode;
  edition: 'community' | 'enterprise' | 'cloud';
  configuredDays?: number;
  planHistoryDays?: number;
}): number => {
  const { mode, edition, configuredDays, planHistoryDays } = params;
  if (mode === 'cloud' || edition === 'cloud') return planHistoryDays ?? COMMUNITY_HISTORY_DAYS;
  if (edition === 'enterprise') {
    return Math.min(
      Math.max(configuredDays ?? ENTERPRISE_HISTORY_DAYS_DEFAULT, 1),
      ENTERPRISE_HISTORY_DAYS_MAX
    );
  }
  return Math.min(configuredDays ?? COMMUNITY_HISTORY_DAYS, COMMUNITY_HISTORY_DAYS);
};
