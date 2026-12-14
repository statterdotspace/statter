import { WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER, EntitlementTier, HeartbeatCapabilities } from '../types';

/**
 * Which plans may create heartbeat monitors. Single source of truth for
 * gating: the guard rejects writes with it, and the dashboard reads the same
 * matrix to lock the type behind an upgrade prompt.
 *
 * Heartbeat monitoring is a Premium feature, matching the pricing table on the
 * marketing site.
 */
export const HEARTBEAT_CAPABILITIES: Record<EntitlementTier, HeartbeatCapabilities> = {
  [WorkspacePlan.FREE]: { enabled: false },
  [WorkspacePlan.PREMIUM]: { enabled: true },
  [WorkspacePlan.BUSINESS]: { enabled: true },
  [WorkspacePlan.ENTERPRISE]: { enabled: true },
  [COMMUNITY_TIER]: { enabled: true },
};
