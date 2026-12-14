import { WorkspacePlan } from '@statter/database';
import { EntitlementTier, NotificationChannelCapabilities } from '../types';
import { NOTIFICATION_CHANNEL_CAPABILITIES } from '../constants/notification-channel-capabilities.constant';

export const getNotificationChannelCapabilities = (
  tier: EntitlementTier | null | undefined
): NotificationChannelCapabilities =>
  NOTIFICATION_CHANNEL_CAPABILITIES[tier as EntitlementTier] ??
  NOTIFICATION_CHANNEL_CAPABILITIES[WorkspacePlan.FREE];
