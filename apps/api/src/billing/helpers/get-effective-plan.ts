import { SubscriptionOrm, WorkspacePlan } from '@statter/database';
import { resolveEffectivePlanId } from '@statter/utils';

export const getEffectivePlan = (subscription: SubscriptionOrm | null | undefined): WorkspacePlan =>
  resolveEffectivePlanId(subscription) as WorkspacePlan;
