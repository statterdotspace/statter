import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import {
  describeTarget,
  describeTierTiming,
  isNotificationRoutingRule,
  isIssueRoutingRule,
  joinAnd,
  notificationName,
  selectMatchingRules,
  tierOffsets,
  type SampleIncident,
} from '@/features/alerting';

export interface SimulatedStep {
  when: string;
  title: string;
  detail?: string;
  tone: 'default' | 'muted' | 'warning';
}

export interface SimulationResult {
  matchedRules: NotificationRule[];
  usedFallback: boolean;
  steps: SimulatedStep[];
}

interface SimulateParams {
  sample: SampleIncident;
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  /** "2 regions" — how many must agree for this sample's monitor. */
  confirmation: string;
}

/**
 * Walks one made-up incident through the configuration the way the API does:
 * notification rules pick the channels (no match → every enabled channel),
 * the first matched rule that names a policy picks the ladder, otherwise the
 * workspace default — which SEV-3 never climbs. Quiet hours and on-call
 * overrides are named, not evaluated: they depend on the moment.
 */
export const simulateIncident = ({
  sample,
  rules,
  notifications,
  policies,
  schedules,
  confirmation,
}: SimulateParams): SimulationResult => {
  const steps: SimulatedStep[] = [
    {
      when: 'Detection',
      title: `Confirmed by ${confirmation} → the incident opens`,
      tone: 'muted',
    },
  ];

  const matched = selectMatchingRules(rules.filter(isNotificationRoutingRule), sample);
  const usedFallback = matched.length === 0;

  const targetIds = usedFallback
    ? notifications.map((notification) => notification.id)
    : [...new Set(matched.flatMap((rule) => rule.notificationIds))];
  const targets = notifications.filter((notification) => targetIds.includes(notification.id));
  const delivered = targets.filter((notification) => notification.enabled);
  const skipped = targets.filter((notification) => !notification.enabled);
  const quiet = delivered.filter((notification) => notification.quietHours?.enabled);

  const via = usedFallback
    ? rules.length
      ? 'No rule matched, so every enabled channel is used'
      : 'No rules yet, so every enabled channel is used'
    : `Matched ${joinAnd(matched.map((rule) => `“${rule.name}”`))}`;

  const notes = [
    via,
    skipped.length ? `${joinAnd(skipped.map(notificationName))} turned off` : null,
    quiet.length ? `quiet hours may hold back ${joinAnd(quiet.map(notificationName))}` : null,
  ].filter(Boolean);

  steps.push(
    delivered.length
      ? {
          when: 'Right away',
          title: `Notify ${joinAnd(delivered.map(notificationName))}`,
          detail: notes.join(' · '),
          tone: 'default',
        }
      : {
          when: 'Right away',
          title: 'Nobody is notified',
          detail: notifications.length
            ? `${notes.join(' · ')} — but it sends to no enabled channel`
            : 'No notification channel is connected yet',
          tone: 'warning',
        }
  );

  const issueRules = selectMatchingRules(rules.filter(isIssueRoutingRule), sample);
  const issueCount = new Set(issueRules.flatMap((rule) => rule.integrationTargetIds)).size;
  if (issueCount) {
    steps.push({
      when: 'Right away',
      title: `File ${issueCount === 1 ? 'an issue' : `${issueCount} issues`} in your tracker`,
      detail: `Matched ${joinAnd(issueRules.map((rule) => `“${rule.name}”`))}`,
      tone: 'default',
    });
  }

  const routedPolicyId = matched.find((rule) => rule.escalationPolicyId)?.escalationPolicyId;
  const defaultPolicy = policies.find((policy) => policy.isDefault) ?? null;
  const policy = routedPolicyId
    ? (policies.find((entry) => entry.id === routedPolicyId) ?? null)
    : sample.severity === 'sev3'
      ? null
      : defaultPolicy;

  if (!policy) {
    steps.push({
      when: 'Afterwards',
      title: 'No escalation — the alert is sent once',
      detail: routedPolicyId
        ? 'The rule points at a policy that was deleted'
        : sample.severity === 'sev3' && defaultPolicy
          ? 'SEV-3 incidents never use the default policy'
          : 'No rule picks a policy and there is no default policy',
      tone: 'warning',
    });
    return { matchedRules: matched, usedFallback, steps };
  }

  const offsets = tierOffsets(policy);
  [...policy.tiers]
    .sort((left, right) => left.order - right.order)
    .forEach((tier, index) => {
      const who = joinAnd(
        tier.targets.map((target) => describeTarget(target, notifications, schedules))
      );
      steps.push({
        when: describeTierTiming(offsets[index]),
        title: offsets[index] === 0 ? `Also page ${who}` : `If still unacknowledged, page ${who}`,
        detail:
          index === 0
            ? `${policy.name}${routedPolicyId ? '' : ' (default policy)'} · step 1`
            : `step ${index + 1}`,
        tone: 'default',
      });
    });

  steps.push({
    when: 'Until acknowledged',
    title:
      policy.repeatTimes > 0
        ? `The ladder starts over, up to ${policy.repeatTimes} more ${policy.repeatTimes === 1 ? 'time' : 'times'}`
        : 'The ladder stops after the last step',
    detail: 'Acknowledging the incident stops it at any point',
    tone: 'muted',
  });

  return { matchedRules: matched, usedFallback, steps };
};
