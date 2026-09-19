import { WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { PLAN_LIMITS } from '../../billing/constants/limits.constants';
import { PlanLimits } from '../../billing/types';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';

/**
 * The workspace's effective plan, resolved from its subscription. Requires the
 * `subscription` relation to be loaded (WorkspaceExistsGuard loads it).
 */
export const getWorkspacePlan = (workspace: WorkspaceOrm): WorkspacePlan =>
  getEffectivePlan(workspace.subscription);

/**
 * The workspace's effective limits.
 *
 * Max counts come from the `workspace_limits` row so a single workspace can be
 * given a custom allowance; `minIntervalSeconds` and `historyDays` stay derived
 * from the plan (not per-workspace overridable). If the limits row is somehow
 * missing, the plan's defaults are used so a check never reads `undefined`.
 */
export const getWorkspaceLimits = (workspace: WorkspaceOrm): PlanLimits => {
  const planDefaults = PLAN_LIMITS[getWorkspacePlan(workspace)];
  const limits = workspace.limits;

  return {
    maxMembers: limits?.maxMembers ?? planDefaults.maxMembers,
    maxProjects: limits?.maxProjects ?? planDefaults.maxProjects,
    maxMonitors: limits?.maxMonitors ?? planDefaults.maxMonitors,
    minIntervalSeconds: planDefaults.minIntervalSeconds,
    historyDays: planDefaults.historyDays,
  };
};
