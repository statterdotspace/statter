import { WorkspacePlan } from '@statter/database';
import { EntitlementTier, HeartbeatCapabilities } from '../types';
import { HEARTBEAT_CAPABILITIES } from '../constants/heartbeat-capabilities.constant';

export const getHeartbeatCapabilities = (
  tier: EntitlementTier | null | undefined
): HeartbeatCapabilities =>
  HEARTBEAT_CAPABILITIES[tier as EntitlementTier] ?? HEARTBEAT_CAPABILITIES[WorkspacePlan.FREE];
