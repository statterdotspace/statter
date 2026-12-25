'use client';

import { useEffect, useState } from 'react';
import type { IncidentSeverity, IncidentTrigger } from '@/entities/incident';
import type { MonitorEnvironment } from '@/entities/monitor';
import type { NotificationConfig } from '@/entities/notification';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import type {
  CreateNotificationRulePayload,
  NotificationRule,
  NotificationRuleConditions,
} from '@/entities/notification-rule';
import {
  describeConditions,
  describeRuleRoute,
  describeTarget,
  describeTierTiming,
  isCatchAll,
  joinAnd,
  tierOffsets,
} from '../../shared/lib/describe';

/** The select cannot hold an empty value, so "no policy of its own" needs a sentinel. */
export const NO_POLICY = '__none__';

interface FormState {
  name: string;
  enabled: boolean;
  severities: IncidentSeverity[];
  environments: MonitorEnvironment[];
  triggers: IncidentTrigger[];
  tags: string[];
  notificationIds: string[];
  integrationTargetIds: string[];
  escalationPolicyId: string;
  continueEvaluating: boolean;
}

const emptyForm = (): FormState => ({
  name: '',
  enabled: true,
  severities: [],
  environments: [],
  triggers: [],
  tags: [],
  notificationIds: [],
  integrationTargetIds: [],
  escalationPolicyId: NO_POLICY,
  continueEvaluating: false,
});

const toForm = (rule: NotificationRule): FormState => ({
  name: rule.name,
  enabled: rule.enabled,
  severities: rule.conditions.severities ?? [],
  environments: rule.conditions.environments ?? [],
  triggers: rule.conditions.triggers ?? [],
  tags: rule.conditions.tags ?? [],
  notificationIds: rule.notificationIds,
  integrationTargetIds: rule.integrationTargetIds ?? [],
  escalationPolicyId: rule.escalationPolicyId ?? NO_POLICY,
  continueEvaluating: rule.continueEvaluating,
});

/** Adds or removes one value from a multi-select list. */
export const toggleValue = <T>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

interface UseNotificationRuleFormParams {
  open: boolean;
  rule: NotificationRule | null;
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  onSubmit: (payload: CreateNotificationRulePayload) => Promise<unknown>;
  onOpenChange: (open: boolean) => void;
}

/**
 * Form state, inline validation and the live preview of the notification rule
 * dialog. The preview tells the same story the API will act on: which
 * incidents match, who hears about it, and which ladder runs afterwards —
 * including the workspace default when the rule names none.
 */
export const useNotificationRuleForm = ({
  open,
  rule,
  rules,
  notifications,
  policies,
  schedules,
  onSubmit,
  onOpenChange,
}: UseNotificationRuleFormParams) => {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(rule ? toForm(rule) : emptyForm());
    setSubmitted(false);
  }, [open, rule]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  const isIssueOnly = form.notificationIds.length === 0 && form.integrationTargetIds.length > 0;
  const defaultPolicy = policies.find((policy) => policy.isDefault) ?? null;

  const conditions: NotificationRuleConditions = {
    // An empty list means "don't care", so it is dropped rather than sent.
    severities: form.severities.length ? form.severities : undefined,
    environments: form.environments.length ? form.environments : undefined,
    triggers: form.triggers.length ? form.triggers : undefined,
    tags: form.tags.length ? form.tags : undefined,
    // Not editable here, but must survive an edit made in this dialog.
    monitorIds: rule?.conditions.monitorIds?.length ? rule.conditions.monitorIds : undefined,
  };

  const escalationPolicyId =
    form.escalationPolicyId === NO_POLICY || isIssueOnly ? null : form.escalationPolicyId;

  const errors = {
    name: !form.name.trim()
      ? 'Give the rule a name so you can tell it apart in the list.'
      : form.name.trim().length > 255
        ? 'Keep the name under 255 characters.'
        : null,
    destinations:
      form.notificationIds.length === 0 && form.integrationTargetIds.length === 0
        ? 'Pick at least one channel to notify.'
        : null,
  };
  const isValid = !errors.name && !errors.destinations;

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSubmitted(true);
    if (!isValid) return;

    try {
      await onSubmit({
        name: form.name.trim(),
        enabled: form.enabled,
        conditions,
        notificationIds: form.notificationIds,
        integrationTargetIds: form.integrationTargetIds,
        escalationPolicyId,
        continueEvaluating: form.continueEvaluating,
      });
      onOpenChange(false);
    } catch {
      // The mutation already toasted the API's message; keep the dialog open to fix it.
    }
  };

  // What actually escalates: the rule's own policy, else the workspace default.
  const ownPolicy = policies.find((policy) => policy.id === escalationPolicyId) ?? null;
  const escalatingPolicy = isIssueOnly ? null : (ownPolicy ?? defaultPolicy);
  const escalationSteps = escalatingPolicy
    ? (() => {
        const offsets = tierOffsets(escalatingPolicy);
        return [...escalatingPolicy.tiers]
          .sort((left, right) => left.order - right.order)
          .map(
            (tier, index) =>
              `${describeTierTiming(offsets[index])}: ${joinAnd(
                tier.targets.map((target) => describeTarget(target, notifications, schedules))
              )}`
          );
      })()
    : [];

  const catchAll = isCatchAll(conditions);
  const blocker = rules.find(
    (entry) =>
      entry.id !== rule?.id &&
      entry.enabled &&
      !entry.continueEvaluating &&
      isCatchAll(entry.conditions)
  );

  const position = rule
    ? null
    : catchAll || !blocker
      ? 'Added at the bottom of the list.'
      : `Placed above “${blocker.name}” so it gets a chance to match.`;

  const conditionCount =
    form.severities.length + form.environments.length + form.triggers.length + form.tags.length;

  return {
    form,
    patch,
    errors: {
      name: submitted ? errors.name : null,
      destinations: submitted ? errors.destinations : null,
    },
    isIssueOnly,
    defaultPolicy,
    handleSubmit,
    preview: {
      name: form.name.trim(),
      enabled: form.enabled,
      catchAll,
      conditions: describeConditions(conditions),
      route: describeRuleRoute(
        {
          notificationIds: form.notificationIds,
          integrationTargetIds: form.integrationTargetIds,
          escalationPolicyId: null,
          continueEvaluating: form.continueEvaluating,
        },
        notifications,
        policies
      ),
      escalation: escalatingPolicy
        ? {
            name: escalatingPolicy.name,
            isDefault: !ownPolicy,
            steps: escalationSteps,
            repeatTimes: escalatingPolicy.repeatTimes,
          }
        : null,
      continueEvaluating: form.continueEvaluating,
      position,
      scene: {
        conditionCount,
        channelCount: form.notificationIds.length,
        escalates: Boolean(escalatingPolicy),
      },
    },
  };
};
