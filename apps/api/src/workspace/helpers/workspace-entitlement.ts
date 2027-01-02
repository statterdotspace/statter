import { WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { PLAN_LIMITS } from '../../billing/constants/limits.constants';
import { PlanLimits } from '../../billing/types';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';

/**
 * The workspace's effective plan.
 */
export const getWorkspacePlan = (workspace: WorkspaceOrm): WorkspacePlan =>
  getEffectivePlan(workspace.subscription);

/**
 * The workspace's effective limits.
 */
export const getWorkspaceLimits = (workspace: WorkspaceOrm): PlanLimits => {
  const planDefaults = PLAN_LIMITS[getWorkspacePlan(workspace)];
  const limits = workspace.limits;

  return {
    maxMembers: limits?.maxMembers ?? planDefaults.maxMembers,
    maxMonitors: limits?.maxMonitors ?? planDefaults.maxMonitors,
    minIntervalSeconds: planDefaults.minIntervalSeconds,
    historyDays: planDefaults.historyDays,
  };
};
