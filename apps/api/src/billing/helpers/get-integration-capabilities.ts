import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { COMMUNITY_TIER, EntitlementTier, IntegrationCapabilities } from '../types';
import { isFeatureLicensed } from './is-feature-licensed';
import { INTEGRATION_CAPABILITIES } from '../constants/integration-capabilities.constant';

export const getIntegrationCapabilities = (
  tier: EntitlementTier | null | undefined
): IntegrationCapabilities =>
  isFeatureLicensed(tier, LicenseFeature.ISSUE_TRACKER_INTEGRATIONS)
    ? (INTEGRATION_CAPABILITIES[tier as EntitlementTier] ??
      INTEGRATION_CAPABILITIES[WorkspacePlan.FREE])
    : INTEGRATION_CAPABILITIES[COMMUNITY_TIER];
