import { WorkspacePlan } from '@statter/database';

export const WORKSPACE_PLAN_CHANGED_EVENT = 'workspace.plan.changed';

export interface WorkspacePlanChangedEvent {
  workspaceId: string;
  plan: WorkspacePlan;
}
