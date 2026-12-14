import { WorkspacePlan } from '@statter/database';
import { isSelfHosted, LicenseFeature } from '@statter/utils';
import { getEditionState } from '../../core/lib/edition-state';
import { EntitlementTier } from '../types';

/**
 * Self-hosted Enterprise is "the tier with the features the token lists": a
 * license that omits a feature does not unlock it. Cloud tiers and Community are
 * not affected. Capability getters call this, so every guard that reads them
 * (and `hasFeature`, `FeatureGuard`, `/config`) respects the token's `features`.
 *
 * Not covered: plan limits (`getWorkspaceLimits`) and extended retention, which
 * follow the edition and the token's `limits`, not `features`.
 */
export const isFeatureLicensed = (
  tier: EntitlementTier | null | undefined,
  feature: LicenseFeature
): boolean =>
  !(
    isSelfHosted() &&
    tier === WorkspacePlan.ENTERPRISE &&
    !getEditionState().features.includes(feature)
  );
