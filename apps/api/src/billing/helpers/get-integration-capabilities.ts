import { WorkspacePlan } from '@statter/database';
import { IntegrationCapabilities } from '../types';
import { INTEGRATION_CAPABILITIES } from '../constants/integration-capabilities.constant';

export const getIntegrationCapabilities = (
  plan: WorkspacePlan | null | undefined
): IntegrationCapabilities =>
  INTEGRATION_CAPABILITIES[plan as WorkspacePlan] ?? INTEGRATION_CAPABILITIES[WorkspacePlan.FREE];
