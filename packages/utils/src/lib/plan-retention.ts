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
