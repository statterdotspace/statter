import { WorkspacePlan } from '@statter/database';
import { ApiKeyCapabilities } from '../types';
import { API_KEY_CAPABILITIES } from '../constants/api-key-capabilities.constant';

export const getApiKeyCapabilities = (
  plan: WorkspacePlan | null | undefined
): ApiKeyCapabilities =>
  API_KEY_CAPABILITIES[plan as WorkspacePlan] ?? API_KEY_CAPABILITIES[WorkspacePlan.FREE];
