import { WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER, EntitlementTier, ApiKeyCapabilities } from '../types';

/**
 * What each plan may do with API keys. Single source of truth for gating:
 * guards reject requests with it, and the API echoes it back so the dashboard
 * can render the locked state instead of duplicating the matrix.
 *
 * Free and Premium have no programmatic access at all (`maxKeys: 0`), which is
 * what keeps "API access" a Business feature.
 */
export const API_KEY_CAPABILITIES: Record<EntitlementTier, ApiKeyCapabilities> = {
  [WorkspacePlan.FREE]: {
    maxKeys: 0,
    maxExpiryDays: 0,
  },
  [WorkspacePlan.PREMIUM]: {
    maxKeys: 0,
    maxExpiryDays: 0,
  },
  [WorkspacePlan.BUSINESS]: {
    maxKeys: 10,
    maxExpiryDays: 365,
  },
  [WorkspacePlan.ENTERPRISE]: {
    maxKeys: 100,
    maxExpiryDays: 3650,
  },
  [COMMUNITY_TIER]: {
    maxKeys: 5,
    maxExpiryDays: 365,
  },
};
