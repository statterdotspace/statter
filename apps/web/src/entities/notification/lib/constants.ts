import type { NotificationChannel } from '../model/types';

export interface NotificationChannelDef {
  channel: NotificationChannel;
  label: string;
  description: string;
  /** How the destination is created: OAuth-style handoff or a plain form. */
  setup: 'oauth' | 'form';
  /** Config fields the form collects, in order. */
  fields: {
    key: string;
    label: string;
    placeholder: string;
    /** Secrets are masked and never rendered back. */
    secret?: boolean;
    optional?: boolean;
  }[];
}

export const notificationChannelDefs: NotificationChannelDef[] = [
  {
    channel: 'email',
    label: 'Email',
    description: 'Alert emails straight to an inbox.',
    setup: 'form',
    fields: [{ key: 'email', label: 'Email address', placeholder: 'oncall@example.com' }],
  },
  {
    channel: 'telegram',
    label: 'Telegram',
    description: 'Instant alerts through the Statter bot.',
    setup: 'oauth',
    fields: [],
  },
  {
    channel: 'slack',
    label: 'Slack',
    description: 'Post into a Slack channel.',
    setup: 'oauth',
    fields: [],
  },
  {
    channel: 'discord',
    label: 'Discord',
    description: 'Post into a Discord channel via webhook.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook URL',
        placeholder: 'https://discord.com/api/webhooks/…',
      },
    ],
  },
  {
    channel: 'teams',
    label: 'Microsoft Teams',
    description: 'Post into a Teams channel via incoming webhook.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook URL',
        placeholder: 'https://outlook.office.com/webhook/…',
      },
    ],
  },
  {
    channel: 'google_chat',
    label: 'Google Chat',
    description: 'Post an incident card into a Google Chat space.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook URL',
        placeholder: 'https://chat.googleapis.com/v1/spaces/…',
      },
    ],
  },
  {
    channel: 'mattermost',
    label: 'Mattermost',
    description: 'Post into a Mattermost channel via incoming webhook.',
    setup: 'form',
    fields: [
      { key: 'webhookUrl', label: 'Webhook URL', placeholder: 'https://chat.example.com/hooks/…' },
      {
        key: 'channel',
        label: 'Channel',
        placeholder: 'town-square — blank uses the webhook default',
        optional: true,
      },
    ],
  },
  {
    channel: 'rocketchat',
    label: 'Rocket.Chat',
    description: 'Post into a Rocket.Chat channel via incoming webhook.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook URL',
        placeholder: 'https://chat.example.com/hooks/ID/TOKEN',
      },
      {
        key: 'channel',
        label: 'Channel',
        placeholder: '#alerts — blank uses the integration default',
        optional: true,
      },
    ],
  },
  {
    channel: 'zulip',
    label: 'Zulip',
    description: 'Post into a Zulip channel as a bot.',
    setup: 'form',
    fields: [
      { key: 'realmUrl', label: 'Realm URL', placeholder: 'https://example.zulipchat.com' },
      { key: 'botEmail', label: 'Bot email', placeholder: 'statter-bot@example.zulipchat.com' },
      { key: 'apiKey', label: 'Bot API key', placeholder: "The bot's API key", secret: true },
      { key: 'channel', label: 'Channel', placeholder: 'incidents' },
      { key: 'topic', label: 'Topic', placeholder: 'Statter alerts', optional: true },
    ],
  },
  {
    channel: 'webhook',
    label: 'Webhook',
    description: 'Signed JSON POST — the escape hatch for anything else.',
    setup: 'form',
    fields: [
      { key: 'url', label: 'Endpoint URL', placeholder: 'https://example.com/hooks/statter' },
      {
        key: 'signingSecret',
        label: 'Signing secret',
        placeholder: 'Used for the X-Statter-Signature HMAC',
        secret: true,
        optional: true,
      },
    ],
  },
  {
    channel: 'pagerduty',
    label: 'PagerDuty',
    description: 'Keep PagerDuty as the pager of record.',
    setup: 'form',
    fields: [
      { key: 'routingKey', label: 'Events API routing key', placeholder: 'R0…', secret: true },
    ],
  },
  {
    channel: 'opsgenie',
    label: 'Opsgenie',
    description: 'Raise and close Opsgenie alerts automatically.',
    setup: 'form',
    fields: [
      { key: 'apiKey', label: 'API key', placeholder: 'GenieKey', secret: true },
      { key: 'region', label: 'Region', placeholder: 'eu (leave blank for US)', optional: true },
    ],
  },
  {
    channel: 'splunk_oncall',
    label: 'Splunk On-Call',
    description: 'Page the rotation, and recover the same incident.',
    setup: 'form',
    fields: [
      {
        key: 'restUrl',
        label: 'REST endpoint URL',
        placeholder: 'https://alert.victorops.com/integrations/generic/…/alert/KEY/ROUTING_KEY',
        secret: true,
      },
    ],
  },
  {
    channel: 'squadcast',
    label: 'Squadcast',
    description: 'Open and resolve Squadcast incidents automatically.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Incident webhook URL',
        placeholder: 'https://api.squadcast.com/v2/incidents/api/…',
        secret: true,
      },
    ],
  },
  {
    channel: 'rootly',
    label: 'Rootly',
    description: 'Raise and resolve Rootly alerts via a webhook source.',
    setup: 'form',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook alert source URL',
        placeholder: 'https://webhooks.rootly.com/webhooks/incoming/generic_webhooks',
      },
      {
        key: 'authToken',
        label: 'Bearer secret',
        placeholder: 'Leave blank if the URL already carries ?secret=',
        secret: true,
        optional: true,
      },
    ],
  },
];

export const notificationChannelLabel = (channel: NotificationChannel): string =>
  notificationChannelDefs.find((def) => def.channel === channel)?.label ?? channel;

/**
 * The field that identifies *where* a destination delivers, used to render a
 * one-line summary without exposing secrets.
 */
export const notificationTargetSummary = (
  channel: NotificationChannel,
  config: Record<string, unknown>
): string => {
  const read = (key: string) => (typeof config[key] === 'string' ? (config[key] as string) : null);

  switch (channel) {
    case 'email':
      return read('email') ?? '—';
    case 'sms':
      return read('to') ?? '—';
    case 'telegram':
      return read('chatId') ? `chat ${read('chatId')}` : 'Connected';
    case 'pagerduty':
    case 'opsgenie':
    case 'splunk_oncall':
    case 'squadcast':
      return 'Credentials stored';
    case 'zulip': {
      const realm = read('realmUrl');
      const channelName = read('channel');
      if (!realm) return channelName ?? '—';
      try {
        return channelName ? `${new URL(realm).host} · ${channelName}` : new URL(realm).host;
      } catch {
        return channelName ? `${realm} · ${channelName}` : realm;
      }
    }
    default: {
      const url = read('webhookUrl') ?? read('url');
      if (!url) return '—';

      let host = url;
      try {
        host = new URL(url).host;
      } catch {
        host = url;
      }

      // Mattermost and Rocket.Chat may override the webhook's own room.
      const room = read('channel');

      return room ? `${host} · ${room}` : host;
    }
  }
};
