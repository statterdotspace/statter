import { EntitlementTier } from '../../billing/types';

/**
 * Emitted by `EditionStateRefresher` when the self-hosted tier changes
 * (community ↔ enterprise), and once after the first refresh at start so a
 * restart or a changed key converges. Listeners must be idempotent.
 *
 * Deliberately not `WORKSPACE_PLAN_CHANGED_EVENT`: that one triggers the
 * destructive cloud downgrade listeners (status page clamp-and-erase).
 */
export const EDITION_TIER_CHANGED_EVENT = 'edition.tier.changed';

export interface EditionTierChangedEvent {
  from: EntitlementTier;
  to: EntitlementTier;
}
