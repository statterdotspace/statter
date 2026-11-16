import { WorkspacePlan } from '@statter/database';
import { MultiRegionCapabilities } from '../types';
import { MULTI_REGION_CAPABILITIES } from '../constants/multi-region-capabilities.constant';

export const getMultiRegionCapabilities = (
  plan: WorkspacePlan | null | undefined
): MultiRegionCapabilities =>
  MULTI_REGION_CAPABILITIES[plan as WorkspacePlan] ??
  MULTI_REGION_CAPABILITIES[WorkspacePlan.FREE];
