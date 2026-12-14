import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { EntitlementTier } from '../types';

/**
 * Lowest tier that includes features not derived from a capability matrix.
 * Escalation policies are not plan-gated in the cloud today, so their minimum
 * there is Free (cloud behaviour unchanged); self-hosted gets them only with a
 * license, because the `community` tier is below every entry's minimum.
 */
export const FEATURE_MIN_PLAN: Partial<Record<LicenseFeature, EntitlementTier>> = {
  [LicenseFeature.SSO]: WorkspacePlan.ENTERPRISE,
  [LicenseFeature.ESCALATION_POLICIES]: WorkspacePlan.FREE,
};

export const TIER_RANK: Record<EntitlementTier, number> = {
  community: 0,
  [WorkspacePlan.FREE]: 1,
  [WorkspacePlan.PREMIUM]: 2,
  [WorkspacePlan.BUSINESS]: 3,
  [WorkspacePlan.ENTERPRISE]: 4,
};

export const FEATURE_LABELS: Record<LicenseFeature, string> = {
  [LicenseFeature.AUDIT_LOG]: 'The audit log',
  [LicenseFeature.SSO]: 'Single sign-on',
  [LicenseFeature.MULTI_REGION]: 'Multi-region monitoring',
  [LicenseFeature.EXTENDED_RETENTION]: 'Extended history retention',
  [LicenseFeature.STATUS_PAGE_CUSTOM_DOMAIN]: 'Custom status page domains',
  [LicenseFeature.STATUS_PAGE_WHITE_LABEL]: 'White-label status pages',
  [LicenseFeature.ESCALATION_POLICIES]: 'Escalation policies',
  [LicenseFeature.ISSUE_TRACKER_INTEGRATIONS]: 'Issue tracker integrations',
};
