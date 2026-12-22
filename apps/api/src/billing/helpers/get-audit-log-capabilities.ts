import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { COMMUNITY_TIER, EntitlementTier, AuditLogCapabilities } from '../types';
import { isFeatureLicensed } from './is-feature-licensed';
import { AUDIT_LOG_CAPABILITIES } from '../constants/audit-log-capabilities.constant';

export const getAuditLogCapabilities = (
  tier: EntitlementTier | null | undefined
): AuditLogCapabilities =>
  isFeatureLicensed(tier, LicenseFeature.AUDIT_LOG)
    ? (AUDIT_LOG_CAPABILITIES[tier as EntitlementTier] ??
      AUDIT_LOG_CAPABILITIES[WorkspacePlan.FREE])
    : AUDIT_LOG_CAPABILITIES[COMMUNITY_TIER];
