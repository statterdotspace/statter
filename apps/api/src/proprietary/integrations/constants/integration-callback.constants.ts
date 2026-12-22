// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { SetMetadata } from '@nestjs/common';
import { IntegrationAuthVariant } from '@statter/database';
import { IntegrationStatePurpose } from '../lib/integration-state';

export const INTEGRATION_STATE_PURPOSE_KEY = 'integration:state-purpose';

export const IntegrationStateFor = (...purposes: IntegrationStatePurpose[]) =>
  SetMetadata(INTEGRATION_STATE_PURPOSE_KEY, purposes);

export const INTEGRATION_AUTH_VARIANT_KEY = 'integration:auth-variant';

export const RequireIntegrationAuthVariant = (variant: IntegrationAuthVariant) =>
  SetMetadata(INTEGRATION_AUTH_VARIANT_KEY, variant);

export const MAX_PENDING_SETUPS_PER_WORKSPACE = 3;
export const PENDING_LIMIT_MESSAGE =
  'Too many unfinished setups — finish or cancel one before starting another';
export const PENDING_GITHUB_APP_NAME = 'GitHub App (setup not finished)';
export const PENDING_SETUP_TTL_MS = 60 * 60 * 1000;
