import { BellRing, CalendarClock, Layers, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { pluralize } from '@/features/alerting';
import type { AlertingSection } from './sections';

export type SetupStepState = 'done' | 'todo' | 'warning';

export interface SetupStep {
  id: 'confirm' | 'notify' | 'escalate' | 'on_call';
  section: AlertingSection;
  icon: LucideIcon;
  title: string;
  /** What this step does, in one line. */
  caption: string;
  state: SetupStepState;
  /** Current state in numbers or words. */
  status: string;
  /** What to do next; only for steps that need attention. */
  cta?: { label: string; href?: string };
}

interface BuildSetupStepsParams {
  notifications: NotificationConfig[];
  rules: NotificationRule[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  confirmation: { label: string; isSingleRegionPlan: boolean };
  channelsHref: string;
}

/**
 * The incident's path as four steps, each with its current state. Channels
 * are the only hard requirement (without one nothing is ever sent); the rest
 * are "done" once they actually take part — a policy nothing runs, or a
 * rotation no policy pages, still needs attention.
 */
export const buildSetupSteps = ({
  notifications,
  rules,
  policies,
  schedules,
  confirmation,
  channelsHref,
}: BuildSetupStepsParams): SetupStep[] => {
  const enabledChannels = notifications.filter((notification) => notification.enabled);

  const notify: SetupStep =
    enabledChannels.length === 0
      ? {
          id: 'notify',
          section: 'rules',
          icon: BellRing,
          title: 'Notify',
          caption: 'Who hears about it first',
          state: 'todo',
          status: notifications.length ? 'All channels are turned off' : 'No channel connected',
          cta: { label: 'Connect a channel', href: channelsHref },
        }
      : {
          id: 'notify',
          section: 'rules',
          icon: BellRing,
          title: 'Notify',
          caption: 'Who hears about it first',
          state: 'done',
          status: rules.length
            ? `${pluralize(rules.length, 'rule')} · ${pluralize(enabledChannels.length, 'channel')}`
            : `All ${pluralize(enabledChannels.length, 'channel')}, no rules`,
          cta: rules.length ? undefined : { label: 'Add a rule' },
        };

  const defaultPolicy = policies.find((policy) => policy.isDefault);
  const usedPolicies = policies.filter(
    (policy) =>
      policy.isDefault ||
      rules.some((rule) => rule.enabled && rule.escalationPolicyId === policy.id)
  );
  const escalate: SetupStep = {
    id: 'escalate',
    section: 'policies',
    icon: Layers,
    title: 'Escalate',
    caption: 'Who gets called if nobody reacts',
    state: usedPolicies.length ? 'done' : policies.length ? 'warning' : 'todo',
    status: usedPolicies.length
      ? defaultPolicy
        ? `${pluralize(policies.length, 'policy', 'policies')} · default: ${defaultPolicy.name}`
        : `${pluralize(policies.length, 'policy', 'policies')}`
      : policies.length
        ? 'No rule uses a policy'
        : 'Alerts are sent once',
    cta: usedPolicies.length
      ? undefined
      : { label: policies.length ? 'Make one the default' : 'Create a policy' },
  };

  const pagedRotation = schedules.some(
    (schedule) =>
      schedule.enabled &&
      usedPolicies.some((policy) =>
        policy.tiers.some((tier) =>
          tier.targets.some(
            (target) => target.variant === 'on_call' && target.scheduleId === schedule.id
          )
        )
      )
  );
  const onCall: SetupStep = {
    id: 'on_call',
    section: 'rotations',
    icon: CalendarClock,
    title: 'On-call',
    caption: 'Whose turn it is to answer',
    state: pagedRotation ? 'done' : schedules.length ? 'warning' : 'todo',
    status: pagedRotation
      ? pluralize(schedules.length, 'rotation')
      : schedules.length
        ? 'No policy pages a rotation'
        : 'No rotation yet',
    cta: pagedRotation
      ? undefined
      : schedules.length
        ? { label: 'Add it to a policy' }
        : { label: 'Create a rotation' },
  };

  const confirm: SetupStep = {
    id: 'confirm',
    section: 'confirmation',
    icon: ShieldCheck,
    title: 'Confirm',
    caption: 'Rule out false alarms',
    state: 'done',
    status: confirmation.isSingleRegionPlan ? 'Single region' : confirmation.label,
  };

  return [confirm, notify, escalate, onCall];
};
