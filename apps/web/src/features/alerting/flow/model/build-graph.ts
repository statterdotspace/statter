import type { Edge, Node } from '@xyflow/react';
import {
  incidentSeverityClass,
  incidentSeverityLabel,
  incidentTriggerClass,
  incidentTriggerLabel,
  type IncidentSeverity,
  type IncidentTrigger,
} from '@/entities/incident';
import {
  monitorEnvironmentClass,
  monitorEnvironmentLabel,
  type MonitorEnvironment,
} from '@/entities/monitor';
import { notificationChannelLabel, type NotificationConfig } from '@/entities/notification';
import { escalationTargetVariantLabel, type EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { isCatchAll, tierOffsets } from '../../shared/lib/describe';
import { isNotificationRoutingRule } from '../../shared/lib/routing';
import type { ConditionChip } from './types';

interface BuildGraphInput {
  rules: NotificationRule[];
  policies: EscalationPolicy[];
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
}

/** Column x-offsets — the four phases an incident travels through. */
const COLUMN_X = {
  trigger: 0,
  rule: 340,
  channel: 760,
  policy: 1140,
} as const;

const RULE_GAP = 176;
const CHANNEL_GAP = 104;
const POLICY_GAP = 200;

/** A rule's coloured condition chips; an empty list marks the catch-all. */
const conditionChips = (rule: NotificationRule): ConditionChip[] => {
  const chips: ConditionChip[] = [];

  (rule.conditions.severities ?? []).forEach((severity: IncidentSeverity) =>
    chips.push({ label: incidentSeverityLabel[severity], className: incidentSeverityClass[severity] })
  );
  (rule.conditions.environments ?? []).forEach((environment: MonitorEnvironment) =>
    chips.push({
      label: monitorEnvironmentLabel[environment],
      className: monitorEnvironmentClass[environment],
    })
  );
  (rule.conditions.triggers ?? []).forEach((trigger: IncidentTrigger) =>
    chips.push({ label: incidentTriggerLabel[trigger], className: incidentTriggerClass[trigger] })
  );
  (rule.conditions.tags ?? []).forEach((tag) =>
    chips.push({ label: `#${tag}`, className: 'border-border bg-muted/60 text-muted-foreground' })
  );

  return chips;
};

/** Centre a column of `count` items (spaced by `gap`) against the rules column. */
const columnOffset = (count: number, gap: number, rulesHeight: number): number =>
  (rulesHeight - Math.max(0, count - 1) * gap) / 2;

/**
 * Turns the alerting configuration into a left-to-right workflow:
 * incident → routing rules (evaluated top-to-bottom) → channels + escalation
 * policies. Rules fall through vertically; a match branches to the right.
 */
export const buildAlertingGraph = ({
  rules,
  policies,
  notifications,
  schedules,
}: BuildGraphInput): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const orderedRules = [...rules].sort((left, right) => left.order - right.order);
  // Without an enabled catch-all, an unmatched incident still reaches every enabled channel.
  const fallsThrough = !orderedRules.some(
    (rule) => rule.enabled && isCatchAll(rule.conditions) && isNotificationRoutingRule(rule)
  );
  const rulesHeight = Math.max(0, orderedRules.length - 1) * RULE_GAP;

  const channelName = (id: string): { name: string; missing: boolean } => {
    const found = notifications.find((entry) => entry.id === id);
    if (!found) return { name: 'Deleted channel', missing: true };
    return { name: found.name ?? notificationChannelLabel(found.channel), missing: false };
  };

  // Order channels and policies by first appearance so wires cross as little
  // as possible, then centre each column against the rules block.
  const channelOrder: string[] = [];
  const policyOrder: string[] = [];
  orderedRules.forEach((rule) => {
    rule.notificationIds.forEach((id) => {
      if (!channelOrder.includes(id)) channelOrder.push(id);
    });
    if (rule.escalationPolicyId && !policyOrder.includes(rule.escalationPolicyId)) {
      policyOrder.push(rule.escalationPolicyId);
    }
  });

  // Trigger — the single incident source, centred on the rules column.
  nodes.push({
    id: 'trigger',
    type: 'trigger',
    position: { x: COLUMN_X.trigger, y: rulesHeight / 2 },
    data: { ruleCount: orderedRules.length },
    draggable: true,
  });

  // Rules — the vertical evaluation spine.
  orderedRules.forEach((rule, index) => {
    const chips = conditionChips(rule);
    nodes.push({
      id: `rule-${rule.id}`,
      type: 'rule',
      position: { x: COLUMN_X.rule, y: index * RULE_GAP },
      data: {
        position: index + 1,
        name: rule.name,
        chips,
        enabled: rule.enabled,
        isCatchAll: chips.length === 0,
        continueEvaluating: rule.continueEvaluating,
        hasFallThrough: index < orderedRules.length - 1 || fallsThrough,
        destinationCount: rule.notificationIds.length,
      },
      draggable: true,
    });

    // Incident enters the first rule; every other rule is reached by
    // falling through from the one above it.
    if (index === 0) {
      edges.push({
        id: `enter-${rule.id}`,
        source: 'trigger',
        sourceHandle: 'out',
        target: `rule-${rule.id}`,
        targetHandle: 'in',
        type: 'smoothstep',
      });
    } else {
      const previous = orderedRules[index - 1];
      edges.push({
        id: `fall-${previous.id}-${rule.id}`,
        source: `rule-${previous.id}`,
        sourceHandle: 'next',
        target: `rule-${rule.id}`,
        targetHandle: 'prev',
        type: 'smoothstep',
        data: { variant: 'fall' },
      });
    }

    // A match branches right to each channel and to the escalation policy.
    rule.notificationIds.forEach((notificationId) => {
      edges.push({
        id: `route-${rule.id}-${notificationId}`,
        source: `rule-${rule.id}`,
        sourceHandle: 'match',
        target: `channel-${notificationId}`,
        targetHandle: 'in',
        type: 'smoothstep',
        data: { variant: 'route' },
      });
    });

    if (rule.escalationPolicyId) {
      edges.push({
        id: `escalate-${rule.id}-${rule.escalationPolicyId}`,
        source: `rule-${rule.id}`,
        sourceHandle: 'match',
        target: `policy-${rule.escalationPolicyId}`,
        targetHandle: 'in',
        type: 'smoothstep',
        animated: true,
        data: { variant: 'escalate' },
      });
    }
  });

  // Channels — deduplicated destinations.
  const channelYOffset = columnOffset(channelOrder.length, CHANNEL_GAP, rulesHeight);
  channelOrder.forEach((id, index) => {
    const found = notifications.find((entry) => entry.id === id);
    const { name, missing } = channelName(id);
    nodes.push({
      id: `channel-${id}`,
      type: 'channel',
      position: { x: COLUMN_X.channel, y: channelYOffset + index * CHANNEL_GAP },
      data: { name, channel: found?.channel ?? 'webhook', missing, caption: 'notified' },
      draggable: true,
    });
  });

  // The implicit last step: nothing matched, so every enabled channel is used.
  const lastRule = orderedRules[orderedRules.length - 1];
  if (fallsThrough && lastRule) {
    nodes.push({
      id: 'channel-fallback',
      type: 'channel',
      position: { x: COLUMN_X.rule + 24, y: orderedRules.length * RULE_GAP },
      data: {
        name: 'All enabled channels',
        channel: 'webhook',
        missing: false,
        fallback: true,
        caption: 'when no rule matches',
      },
      draggable: true,
    });
    edges.push({
      id: `fall-${lastRule.id}-fallback`,
      source: `rule-${lastRule.id}`,
      sourceHandle: 'next',
      target: 'channel-fallback',
      targetHandle: 'top',
      type: 'smoothstep',
      data: { variant: 'fall' },
    });
  }

  // Escalation policies — each with its tier ladder rendered inside.
  const policyYOffset = columnOffset(policyOrder.length, POLICY_GAP, rulesHeight);
  policyOrder.forEach((id, index) => {
    const policy = policies.find((entry) => entry.id === id);
    if (!policy) return;

    const offsets = tierOffsets(policy);
    const tiers = [...policy.tiers]
      .sort((left, right) => left.order - right.order)
      .map((tier, tierIndex) => ({
        order: tier.order,
        offsetMinutes: offsets[tierIndex],
        targets: tier.targets.map((target) => {
          if (target.variant === 'notification') {
            return channelName(target.notificationId ?? '').name;
          }
          if (target.variant === 'on_call') {
            const schedule = schedules.find((entry) => entry.id === target.scheduleId);
            return schedule ? `Whoever is on call in ${schedule.name}` : 'Deleted rotation';
          }
          return escalationTargetVariantLabel.all_members;
        }),
      }));

    nodes.push({
      id: `policy-${id}`,
      type: 'policy',
      position: { x: COLUMN_X.policy, y: policyYOffset + index * POLICY_GAP },
      data: {
        name: policy.name,
        isDefault: policy.isDefault,
        repeatTimes: policy.repeatTimes,
        tiers,
      },
      draggable: true,
    });
  });

  return { nodes, edges };
};
