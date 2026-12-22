import { WorkspacePlan } from '@statter/database';
import { SELF_HOSTED_MAX_WORKSPACES } from '../constants/workspace-limits.constants';
import { EntitlementTier } from '../types';

export const getMaxWorkspaces = (tier: EntitlementTier): number =>
  tier === WorkspacePlan.ENTERPRISE
    ? SELF_HOSTED_MAX_WORKSPACES[WorkspacePlan.ENTERPRISE]
    : SELF_HOSTED_MAX_WORKSPACES.community;
