import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { COMMUNITY_TIER, EntitlementTier, MultiRegionCapabilities } from '../types';
import { isFeatureLicensed } from './is-feature-licensed';
import { MULTI_REGION_CAPABILITIES } from '../constants/multi-region-capabilities.constant';

export const getMultiRegionCapabilities = (
  tier: EntitlementTier | null | undefined
): MultiRegionCapabilities =>
  isFeatureLicensed(tier, LicenseFeature.MULTI_REGION)
    ? (MULTI_REGION_CAPABILITIES[tier as EntitlementTier] ??
      MULTI_REGION_CAPABILITIES[WorkspacePlan.FREE])
    : MULTI_REGION_CAPABILITIES[COMMUNITY_TIER];
