import { NotificationChannel, WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER, EntitlementTier, NotificationChannelCapabilities } from '../types';

/**
 * The team-messenger destinations, which sit on the same pricing row as Slack,
 * Discord and Telegram — "Slack, Discord, Telegram & team chat" — and so start
 * at Premium.
 */
export const CHAT_NOTIFICATION_CHANNELS: NotificationChannel[] = [
  NotificationChannel.GOOGLE_CHAT,
  NotificationChannel.MATTERMOST,
  NotificationChannel.ROCKETCHAT,
  NotificationChannel.ZULIP,
];

/**
 * Which plans may connect a team-chat destination. Single source of truth for
 * gating: the guard rejects writes with it, and the dashboard reads the same
 * matrix to lock those cards behind an upgrade prompt.
 *
 * Email stays available on every plan, and the channels that predate this
 * matrix (Slack, Discord, Telegram, webhooks) are deliberately left
 * unrestricted — they have never been enforced in the API, and tightening them
 * now would cut off free workspaces that already deliver through them.
 */
export const NOTIFICATION_CHANNEL_CAPABILITIES: Record<
  EntitlementTier,
  NotificationChannelCapabilities
> = {
  [WorkspacePlan.FREE]: { chatChannels: false },
  [WorkspacePlan.PREMIUM]: { chatChannels: true },
  [WorkspacePlan.BUSINESS]: { chatChannels: true },
  [WorkspacePlan.ENTERPRISE]: { chatChannels: true },
  [COMMUNITY_TIER]: { chatChannels: true },
};
