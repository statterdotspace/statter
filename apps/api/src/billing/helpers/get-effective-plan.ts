import { SubscriptionOrm, SubscriptionStatus, WorkspacePlan } from '@statter/database';

const ENTITLING_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.PAST_DUE,
]);

export const getEffectivePlan = (
  subscription: SubscriptionOrm | null | undefined
): WorkspacePlan => {
  if (!subscription) return WorkspacePlan.FREE;
  if (!ENTITLING_STATUSES.has(subscription.status)) return WorkspacePlan.FREE;
  return subscription.plan;
};
