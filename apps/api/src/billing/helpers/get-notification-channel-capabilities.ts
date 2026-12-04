import { WorkspacePlan } from '@statter/database';
import { NotificationChannelCapabilities } from '../types';
import { NOTIFICATION_CHANNEL_CAPABILITIES } from '../constants/notification-channel-capabilities.constant';

export const getNotificationChannelCapabilities = (
  plan: WorkspacePlan | null | undefined
): NotificationChannelCapabilities =>
  NOTIFICATION_CHANNEL_CAPABILITIES[plan as WorkspacePlan] ??
  NOTIFICATION_CHANNEL_CAPABILITIES[WorkspacePlan.FREE];
