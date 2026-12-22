import { WorkspacePlan } from '@statter/database';
import { PLAN_HISTORY_DAYS } from '@statter/utils';
import { COMMUNITY_TIER, EntitlementTier, PlanLimits } from '../types';

/**
 * Still the one place limits are read from (`getWorkspaceLimits`); `historyDays`
 * lives in `@statter/utils` because the scheduler enforces the same window.
 */
export const PLAN_LIMITS: Record<EntitlementTier, PlanLimits> = {
  [WorkspacePlan.FREE]: {
    maxMembers: 1,
    maxMonitors: 5,
    minIntervalSeconds: 300,
    historyDays: PLAN_HISTORY_DAYS.free,
  },
  [WorkspacePlan.PREMIUM]: {
    maxMembers: 5,
    maxMonitors: 50,
    minIntervalSeconds: 60,
    historyDays: PLAN_HISTORY_DAYS.premium,
  },
  [WorkspacePlan.BUSINESS]: {
    maxMembers: 100,
    maxMonitors: 200,
    minIntervalSeconds: 30,
    historyDays: PLAN_HISTORY_DAYS.business,
  },
  [WorkspacePlan.ENTERPRISE]: {
    maxMembers: 1000,
    maxMonitors: 100000,
    minIntervalSeconds: 30,
    historyDays: PLAN_HISTORY_DAYS.enterprise,
  },
  [COMMUNITY_TIER]: {
    maxMembers: 10,
    maxMonitors: 50,
    minIntervalSeconds: 60,
    historyDays: 30,
  },
};
