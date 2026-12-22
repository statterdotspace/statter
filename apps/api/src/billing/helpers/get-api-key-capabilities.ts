import { WorkspacePlan } from '@statter/database';
import { EntitlementTier, ApiKeyCapabilities } from '../types';
import { API_KEY_CAPABILITIES } from '../constants/api-key-capabilities.constant';

export const getApiKeyCapabilities = (
  tier: EntitlementTier | null | undefined
): ApiKeyCapabilities =>
  API_KEY_CAPABILITIES[tier as EntitlementTier] ?? API_KEY_CAPABILITIES[WorkspacePlan.FREE];
