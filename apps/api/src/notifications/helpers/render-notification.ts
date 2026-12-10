import { IncidentSeverity } from '@statter/database';
import { NotificationVariant, NotificationPayload } from '../types/notification.types';

const EMOJI_BY_VARIANT: Record<NotificationVariant, string> = {
  opened: '🔴',
  escalated: '🟠',
  acknowledged: '🟡',
  resolved: '🟢',
  test: '🧪',
};

const VERB_BY_VARIANT: Record<NotificationVariant, string> = {
  opened: 'Incident opened',
  escalated: 'Incident escalated',
  acknowledged: 'Incident acknowledged',
  resolved: 'Incident resolved',
  test: 'Test notification',
};

export const notificationEmoji = (variant: NotificationVariant): string =>
  EMOJI_BY_VARIANT[variant] ?? '🔵';

export const severityLabel = (severity: IncidentSeverity): string =>
  severity.toUpperCase().replace('SEV', 'SEV-');

/** One line that already says everything someone needs from a lock screen. */
export const notificationHeadline = (payload: NotificationPayload): string =>
  `${notificationEmoji(payload.variant)} ${severityLabel(payload.severity)} · ${VERB_BY_VARIANT[payload.variant]}: ${payload.monitorName}`;

/** Label/value pairs shared by every provider, in a stable order. */
export const notificationFacts = (payload: NotificationPayload): [string, string][] => {
  const facts: [string, string][] = [
    ['Severity', severityLabel(payload.severity)],
    ['Trigger', payload.trigger],
    ['Environment', payload.environment],
  ];

  if (payload.monitorUrl) facts.push(['URL', payload.monitorUrl]);
  if (payload.statusCode !== null) facts.push(['Status code', String(payload.statusCode)]);
  if (payload.latencyMs !== null) facts.push(['Latency', `${payload.latencyMs}ms`]);
  if (payload.errorMessage) facts.push(['Error', payload.errorMessage]);
  if (payload.escalationTier !== undefined) {
    facts.push(['Escalation tier', String(payload.escalationTier)]);
  }
  if (payload.durationSeconds !== undefined) {
    facts.push(['Duration', formatDuration(payload.durationSeconds)]);
  }
  if (payload.acknowledgedBy) facts.push(['Acknowledged by', payload.acknowledgedBy]);
  if (payload.tags.length > 0) facts.push(['Tags', payload.tags.join(', ')]);

  facts.push(['Region', payload.region]);
  facts.push(['Time', payload.checkedAt.toISOString()]);

  return facts;
};

/**
 * The same facts as one plain-text block, for destinations whose body is a
 * description field rather than a structured list — the on-call tools.
 */
export const notificationDetailsText = (payload: NotificationPayload): string =>
  notificationFacts(payload)
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n');

/** "6m 12s" reads better than "372 seconds" on a status line. */
export const formatDuration = (seconds: number): string => {
  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainder}s`;

  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
};

/** Escapes the five characters that break HTML in a Telegram message. */
export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
