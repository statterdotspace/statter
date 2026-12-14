import { WorkspaceOrm } from '@statter/database';
import { isSelfHosted, resolveHistoryDays } from '@statter/utils';
import { PLAN_LIMITS } from '../../billing/constants/limits.constants';
import { EntitlementTier, PlanLimits } from '../../billing/types';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';
import { getConfiguredHistoryDays, getEditionState } from '../../core/lib/edition-state';

export const getWorkspacePlan = (workspace: WorkspaceOrm): EntitlementTier =>
  getEffectivePlan(workspace.subscription);

/**
 * Self-hosted limits come from the instance edition, never from the stored
 * `workspace.limits` (which only a cloud subscription keeps in sync): the tier
 * defaults, narrowed or widened by the limits embedded in the license.
 */
export const getSelfHostedLimits = (tier: EntitlementTier): PlanLimits => {
  const { edition, limits } = getEditionState();
  const defaults = PLAN_LIMITS[tier];

  return {
    maxMembers: limits?.maxMembers ?? defaults.maxMembers,
    maxMonitors: limits?.maxMonitors ?? defaults.maxMonitors,
    minIntervalSeconds: defaults.minIntervalSeconds,
    historyDays: resolveHistoryDays({
      mode: 'self-hosted',
      edition,
      configuredDays: limits?.historyDays ?? getConfiguredHistoryDays(),
    }),
  };
};

/**
 * The workspace's effective limits.
 */
export const getWorkspaceLimits = (workspace: WorkspaceOrm): PlanLimits => {
  const tier = getWorkspacePlan(workspace);
  if (isSelfHosted()) return getSelfHostedLimits(tier);

  const planDefaults = PLAN_LIMITS[tier];
  const limits = workspace.limits;

  return {
    maxMembers: limits?.maxMembers ?? planDefaults.maxMembers,
    maxMonitors: limits?.maxMonitors ?? planDefaults.maxMonitors,
    minIntervalSeconds: planDefaults.minIntervalSeconds,
    historyDays: planDefaults.historyDays,
  };
};
