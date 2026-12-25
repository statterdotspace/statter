import type { ComponentType } from 'react';
import { Smartphone } from 'lucide-react';
import type { NotificationChannel } from '@/entities/notification';
import {
  DiscordIcon,
  GoogleChatIcon,
  MailIcon,
  MattermostIcon,
  MicrosoftTeamsIcon,
  OpsGenieIcon,
  PagerDutyIcon,
  RocketChatIcon,
  RootlyIcon,
  SlackIcon,
  SplunkOnCallIcon,
  SquadcastIcon,
  TelegramIcon,
  WebhookIcon,
  ZulipIcon,
} from '@/shared/ui/icons/notifications';

export const channelIcon: Record<NotificationChannel, ComponentType<{ className?: string }>> = {
  email: MailIcon,
  telegram: TelegramIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  teams: MicrosoftTeamsIcon,
  google_chat: GoogleChatIcon,
  mattermost: MattermostIcon,
  rocketchat: RocketChatIcon,
  zulip: ZulipIcon,
  webhook: WebhookIcon,
  sms: Smartphone,
  pagerduty: PagerDutyIcon,
  opsgenie: OpsGenieIcon,
  splunk_oncall: SplunkOnCallIcon,
  squadcast: SquadcastIcon,
  rootly: RootlyIcon,
};
