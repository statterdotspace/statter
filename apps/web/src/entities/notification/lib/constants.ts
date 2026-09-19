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
      { key: 'webhookUrl', label: 'Webhook URL', placeholder: 'https://outlook.office.com/webhook/…' },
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
      return 'Credentials stored';
    default: {
      const url = read('webhookUrl') ?? read('url');
      if (!url) return '—';
      try {
        return new URL(url).host;
      } catch {
        return url;
      }
    }
  }
};
