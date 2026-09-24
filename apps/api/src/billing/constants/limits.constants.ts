import { WorkspacePlan } from '@statter/database';
import { PlanLimits } from '../types';

export const PLAN_LIMITS: Record<WorkspacePlan, PlanLimits> = {
  [WorkspacePlan.FREE]: {
    maxMembers: 1,
    maxMonitors: 5,
    minIntervalSeconds: 300,
    historyDays: 30,
  },
  [WorkspacePlan.PREMIUM]: {
    maxMembers: 5,
    maxMonitors: 50,
    minIntervalSeconds: 60,
    historyDays: 90,
  },
  [WorkspacePlan.BUSINESS]: {
    maxMembers: 100,
    maxMonitors: 200,
    minIntervalSeconds: 30,
    historyDays: 365,
  },
  [WorkspacePlan.ENTERPRISE]: {
    maxMembers: 1000,
    maxMonitors: 100000,
    minIntervalSeconds: 30,
    historyDays: 3650,
  },
};
