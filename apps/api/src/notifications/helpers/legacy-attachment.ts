import { NotificationPayload, NotificationVariant } from '../types/notification.types';
import { notificationFacts } from './render-notification';

/**
 * Attachment accent colours, by how bad the news is. Same palette as the
 * Discord embed and the Teams card, in the `#RRGGBB` form that Mattermost and
 * Rocket.Chat both expect.
 */
export const ATTACHMENT_COLOR_BY_VARIANT: Record<NotificationVariant, string> = {
  opened: '#DC2626',
  escalated: '#EA580C',
  acknowledged: '#CA8A04',
  resolved: '#16A34A',
  test: '#6B7280',
};

export const attachmentColor = (variant: NotificationVariant): string =>
  ATTACHMENT_COLOR_BY_VARIANT[variant] ?? ATTACHMENT_COLOR_BY_VARIANT.opened;

/** A value this short sits next to its neighbour instead of on its own row. */
const SHORT_FIELD_MAX_LENGTH = 40;

export interface LegacyAttachmentField {
  title: string;
  value: string;
  short: boolean;
}

/**
 * The incident facts as the legacy Slack-style attachment `fields` array.
 *
 * Mattermost and Rocket.Chat both render this shape, and neither accepts
 * Slack's Block Kit — which is why this is a separate helper rather than
 * something lifted out of the Slack provider's `blocks` builder.
 */
export const legacyAttachmentFields = (payload: NotificationPayload): LegacyAttachmentField[] =>
  notificationFacts(payload).map(([title, value]) => ({
    title,
    value,
    short: value.length <= SHORT_FIELD_MAX_LENGTH,
  }));
