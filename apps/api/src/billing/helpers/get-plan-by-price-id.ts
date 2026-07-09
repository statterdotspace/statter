import { WorkspacePlan } from '@statter/database';
import { getBillingPlans } from '@/billing/helpers/get-billing-plans';

export const getPlanByPriceId = (priceId: string): WorkspacePlan | null => {
  const plans = getBillingPlans();
  const match = plans.find((plan) => plan.paddlePriceId === priceId);
  return match?.plan ?? null;
};
