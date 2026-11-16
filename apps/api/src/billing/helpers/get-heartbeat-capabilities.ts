import { WorkspacePlan } from '@statter/database';
import { HeartbeatCapabilities } from '../types';
import { HEARTBEAT_CAPABILITIES } from '../constants/heartbeat-capabilities.constant';

export const getHeartbeatCapabilities = (
  plan: WorkspacePlan | null | undefined
): HeartbeatCapabilities =>
  HEARTBEAT_CAPABILITIES[plan as WorkspacePlan] ?? HEARTBEAT_CAPABILITIES[WorkspacePlan.FREE];
