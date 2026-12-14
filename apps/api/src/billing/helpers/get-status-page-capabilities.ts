import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { EntitlementTier, StatusPageCapabilities } from '../types';
import { STATUS_PAGE_CAPABILITIES } from '../constants/status-page-capabilities.constant';
import { isFeatureLicensed } from './is-feature-licensed';

export const getStatusPageCapabilities = (
  tier: EntitlementTier | null | undefined
): StatusPageCapabilities => {
  const capabilities =
    STATUS_PAGE_CAPABILITIES[tier as EntitlementTier] ??
    STATUS_PAGE_CAPABILITIES[WorkspacePlan.FREE];

  // A self-hosted token may omit these two; the rest of the page features follow the tier.
  return {
    ...capabilities,
    customDomain:
      capabilities.customDomain &&
      isFeatureLicensed(tier, LicenseFeature.STATUS_PAGE_CUSTOM_DOMAIN),
    hideBranding:
      capabilities.hideBranding && isFeatureLicensed(tier, LicenseFeature.STATUS_PAGE_WHITE_LABEL),
  };
};
