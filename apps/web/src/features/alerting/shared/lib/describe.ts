import { incidentSeverityLabel, incidentTriggerLabel } from '@/entities/incident';
import { monitorEnvironmentLabel } from '@/entities/monitor';
import { notificationChannelLabel, type NotificationConfig } from '@/entities/notification';
import type { EscalationPolicy, EscalationTarget } from '@/entities/escalation-policy';
import type { NotificationRule, NotificationRuleConditions } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';

/**
 * Plain-English pieces the alerting page is written in. Lists, dialogs, the
 * preview and the incident walk-through all describe the same configuration,
 * so they describe it with the same words.
 */

/** "a", "a or b", "a, b or c". */
export const joinOr = (items: string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;

/** "a", "a and b", "a, b and c". */
export const joinAnd = (items: string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export const pluralize = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** No condition at all — the rule matches every incident. */
export const isCatchAll = (conditions: NotificationRuleConditions): boolean =>
  !conditions.severities?.length &&
  !conditions.environments?.length &&
  !conditions.triggers?.length &&
  !conditions.tags?.length &&
  !conditions.monitorIds?.length;

/** "SEV-1 or SEV-2 availability incidents in Production on monitors tagged #api". */
export const describeConditions = (conditions: NotificationRuleConditions): string => {
  if (isCatchAll(conditions)) return 'Any incident';

  const severities = (conditions.severities ?? []).map((value) => incidentSeverityLabel[value]);
  const triggers = (conditions.triggers ?? []).map((value) =>
    incidentTriggerLabel[value].toLowerCase()
  );
  const environments = (conditions.environments ?? []).map(
    (value) => monitorEnvironmentLabel[value]
  );
  const tags = (conditions.tags ?? []).map((tag) => `#${tag}`);

  const head = [joinOr(severities), joinOr(triggers)].filter(Boolean).join(' ');
  const parts = [`${head ? `${head} ` : ''}incidents`];
  if (environments.length) parts.push(`in ${joinOr(environments)}`);
  if (tags.length) parts.push(`on monitors tagged ${joinOr(tags)}`);
  if (conditions.monitorIds?.length) {
    parts.push(`on ${pluralize(conditions.monitorIds.length, 'selected monitor')}`);
  }

  const sentence = parts.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
};

export const notificationName = (notification: NotificationConfig): string =>
  notification.name ?? notificationChannelLabel(notification.channel);

/** A destination by id; deleted ones stay visible so a dangling reference can be fixed. */
export const destinationName = (id: string, notifications: NotificationConfig[]): string => {
  const found = notifications.find((entry) => entry.id === id);
  return found ? notificationName(found) : 'Deleted channel';
};

export const describeTarget = (
  target: EscalationTarget,
  notifications: NotificationConfig[],
  schedules: OnCallSchedule[]
): string => {
  if (target.variant === 'notification') {
    return target.notificationId
      ? destinationName(target.notificationId, notifications)
      : 'a channel (not picked yet)';
  }
  if (target.variant === 'on_call') {
    if (!target.scheduleId) return 'whoever is on call (rotation not picked yet)';
    const schedule = schedules.find((entry) => entry.id === target.scheduleId);
    return schedule ? `whoever is on call in ${schedule.name}` : 'a deleted rotation';
  }
  return 'everyone in the workspace';
};

/** "1 h 30 min", "45 min". */
export const formatMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

/** When a tier fires, measured from when the incident opened. */
export const describeTierTiming = (offsetMinutes: number): string =>
  offsetMinutes === 0 ? 'Right away' : `After ${formatMinutes(offsetMinutes)}`;

/** Each tier waits after the previous one, so the offsets add up. */
export const tierOffsets = (policy: Pick<EscalationPolicy, 'tiers'>): number[] => {
  let total = 0;
  return [...policy.tiers]
    .sort((left, right) => left.order - right.order)
    .map((tier) => {
      total += Math.max(0, tier.delayMinutes || 0);
      return total;
    });
};

/** The one-line story of a rule: when → notify → escalate. */
export const describeRuleRoute = (
  rule: Pick<
    NotificationRule,
    'notificationIds' | 'integrationTargetIds' | 'escalationPolicyId' | 'continueEvaluating'
  >,
  notifications: NotificationConfig[],
  policies: EscalationPolicy[]
): string => {
  const channels = rule.notificationIds.map((id) => destinationName(id, notifications));
  const issues = rule.integrationTargetIds?.length ?? 0;

  if (channels.length === 0 && issues === 0) return 'Stays silent — no one is notified';

  const parts: string[] = [];
  if (channels.length) parts.push(`notify ${joinAnd(channels)}`);
  if (issues) parts.push(`file ${pluralize(issues, 'issue')}`);

  if (channels.length && rule.escalationPolicyId) {
    const policy = policies.find((entry) => entry.id === rule.escalationPolicyId);
    parts.push(policy ? `escalate via ${policy.name}` : 'escalate via a deleted policy');
  }

  const sentence = parts.join(', then ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
};
