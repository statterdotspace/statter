import { WorkspacePlan } from '@statter/database';
import { PlanLimits } from '@/billing/types';

export const PLAN_LIMITS: Record<WorkspacePlan, PlanLimits> = {
  [WorkspacePlan.FREE]: {
    maxMembers: 1,
    maxProjects: 3,
    maxMonitors: 10,
    minIntervalSeconds: 300,
  },
  [WorkspacePlan.PRO]: {
    maxMembers: 10,
    maxProjects: 25,
    maxMonitors: 50,
    minIntervalSeconds: 60,
  },
  [WorkspacePlan.ENTERPRISE]: {
    maxMembers: 50,
    maxProjects: 100,
    maxMonitors: 250,
    minIntervalSeconds: 30,
  },
};
