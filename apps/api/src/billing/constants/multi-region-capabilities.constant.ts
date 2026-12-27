import { WorkspacePlan } from '@statter/database';
import { MONITOR_REGION_IDS } from '@statter/utils';
import { COMMUNITY_TIER, EntitlementTier, MultiRegionCapabilities } from '../types';

/**
 * How many regions one monitor may be checked from. Single source of truth for
 * gating: the guard rejects writes with it, and the dashboard reads the same
 * matrix to lock the multi-select behind an upgrade prompt.
 *
 * Every plan monitors from one region; checking the same monitor from several
 * locations at once — and with it the cross-region confirmation that keeps a
 * local network blip from paging anyone — starts at Business, matching the
 * pricing table on the marketing site.
 */
export const MULTI_REGION_CAPABILITIES: Record<EntitlementTier, MultiRegionCapabilities> = {
  [WorkspacePlan.FREE]: { maxRegions: 1 },
  [WorkspacePlan.PREMIUM]: { maxRegions: 1 },
  [WorkspacePlan.BUSINESS]: { maxRegions: MONITOR_REGION_IDS.length },
  [WorkspacePlan.ENTERPRISE]: { maxRegions: MONITOR_REGION_IDS.length },
  [COMMUNITY_TIER]: { maxRegions: 1 },
};
