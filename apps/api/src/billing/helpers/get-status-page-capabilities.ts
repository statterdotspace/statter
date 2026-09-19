import { WorkspacePlan } from '@statter/database';
import { StatusPageCapabilities } from '../types';
import { STATUS_PAGE_CAPABILITIES } from '../constants/status-page-capabilities.constant';

export const getStatusPageCapabilities = (
  plan: WorkspacePlan | null | undefined
): StatusPageCapabilities =>
  STATUS_PAGE_CAPABILITIES[plan as WorkspacePlan] ?? STATUS_PAGE_CAPABILITIES[WorkspacePlan.FREE];
