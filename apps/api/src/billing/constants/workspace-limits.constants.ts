import { WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER } from '../types';

/**
 * Self-hosted only: how many workspaces the whole instance may hold. The other
 * community limits apply per workspace, so without this cap they would be bypassed
 * by creating more workspaces. Cloud ignores it.
 */
export const SELF_HOSTED_MAX_WORKSPACES = {
  [COMMUNITY_TIER]: 3,
  [WorkspacePlan.ENTERPRISE]: 1000,
} as const;
