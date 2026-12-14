import { LicenseFeature } from '@statter/utils';
import { FEATURE_MIN_PLAN, TIER_RANK } from '../constants/feature-min-plan.constant';
import { PLAN_LIMITS } from '../constants/limits.constants';
import { EntitlementTier } from '../types';
import { isFeatureLicensed } from './is-feature-licensed';
import { getAuditLogCapabilities } from './get-audit-log-capabilities';
import { getIntegrationCapabilities } from './get-integration-capabilities';
import { getMultiRegionCapabilities } from './get-multi-region-capabilities';
import { getStatusPageCapabilities } from './get-status-page-capabilities';

const BASE_HISTORY_DAYS = 30;

/** Derived from the capability matrices so they stay the single source of truth; the rest use `FEATURE_MIN_PLAN`. */
export const hasFeature = (tier: EntitlementTier, feature: LicenseFeature): boolean => {
  switch (feature) {
    case LicenseFeature.AUDIT_LOG:
      return getAuditLogCapabilities(tier).enabled;
    case LicenseFeature.MULTI_REGION:
      return getMultiRegionCapabilities(tier).maxRegions > 1;
    case LicenseFeature.STATUS_PAGE_CUSTOM_DOMAIN:
      return getStatusPageCapabilities(tier).customDomain;
    case LicenseFeature.STATUS_PAGE_WHITE_LABEL:
      return getStatusPageCapabilities(tier).hideBranding;
    case LicenseFeature.EXTENDED_RETENTION:
      return (
        isFeatureLicensed(tier, feature) &&
        (PLAN_LIMITS[tier]?.historyDays ?? BASE_HISTORY_DAYS) > BASE_HISTORY_DAYS
      );
    case LicenseFeature.ISSUE_TRACKER_INTEGRATIONS:
      return getIntegrationCapabilities(tier).maxConnections > 0;
    default: {
      const min = FEATURE_MIN_PLAN[feature];
      return (
        min !== undefined && TIER_RANK[tier] >= TIER_RANK[min] && isFeatureLicensed(tier, feature)
      );
    }
  }
};
