import { isSelfHosted } from '@statter/utils';
import { getSelfHostedTier } from '../../billing/helpers/get-effective-plan';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';

/**
 * Whether pages may be served from their custom domain right now. Cloud: always
 * (the plan listener already clears domains on downgrade). Self-hosted: only
 * while the license tier includes custom domains; the stored domain is kept, so
 * a new license brings it back without any write.
 */
export const isCustomDomainServed = (): boolean =>
  !isSelfHosted() || getStatusPageCapabilities(getSelfHostedTier()).customDomain;
