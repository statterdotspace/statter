import { WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER, EntitlementTier, IntegrationCapabilities } from '../types';

export const INTEGRATION_CAPABILITIES: Record<EntitlementTier, IntegrationCapabilities> = {
  [WorkspacePlan.FREE]: { maxConnections: 0, selfHosted: false },
  [WorkspacePlan.PREMIUM]: { maxConnections: 2, selfHosted: false },
  [WorkspacePlan.BUSINESS]: { maxConnections: 10, selfHosted: true },
  [WorkspacePlan.ENTERPRISE]: { maxConnections: 100, selfHosted: true },
  [COMMUNITY_TIER]: { maxConnections: 0, selfHosted: false },
};
