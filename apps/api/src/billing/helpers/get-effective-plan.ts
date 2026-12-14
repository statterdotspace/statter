import { SubscriptionOrm, WorkspacePlan } from '@statter/database';
import { isSelfHosted, resolveEffectivePlanId } from '@statter/utils';
import { getEditionState } from '../../core/lib/edition-state';
import { COMMUNITY_TIER, EntitlementTier } from '../types';

export const getSelfHostedTier = (): EntitlementTier =>
  getEditionState().edition === 'enterprise' ? WorkspacePlan.ENTERPRISE : COMMUNITY_TIER;

export const getEffectivePlan = (
  subscription: SubscriptionOrm | null | undefined
): EntitlementTier =>
  isSelfHosted() ? getSelfHostedTier() : (resolveEffectivePlanId(subscription) as WorkspacePlan);
