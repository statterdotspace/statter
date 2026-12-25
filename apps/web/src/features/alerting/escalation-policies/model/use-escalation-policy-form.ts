'use client';

import { useEffect, useState } from 'react';
import type {
  CreateEscalationPolicyPayload,
  EscalationPolicy,
  EscalationTarget,
  EscalationTier,
} from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import {
  describeTarget,
  describeTierTiming,
  formatMinutes,
  joinAnd,
  tierOffsets,
} from '../../shared/lib/describe';

interface FormState {
  name: string;
  description: string;
  isDefault: boolean;
  repeatTimes: number;
  tiers: EscalationTier[];
}

const MAX_DELAY_MINUTES = 1440;
const MAX_REPEATS = 10;

/** A fresh ladder starts with one immediate step, which is the common case. */
const emptyForm = (): FormState => ({
  name: '',
  description: '',
  isDefault: false,
  repeatTimes: 0,
  tiers: [{ order: 1, delayMinutes: 0, targets: [{ variant: 'notification' }] }],
});

const toForm = (policy: EscalationPolicy): FormState => ({
  name: policy.name,
  description: policy.description ?? '',
  isDefault: policy.isDefault,
  repeatTimes: policy.repeatTimes,
  tiers: policy.tiers.length
    ? [...policy.tiers].sort((left, right) => left.order - right.order)
    : emptyForm().tiers,
});

const isTargetComplete = (target: EscalationTarget) =>
  target.variant === 'all_members' ||
  (target.variant === 'notification' && Boolean(target.notificationId)) ||
  (target.variant === 'on_call' && Boolean(target.scheduleId));

const tierError = (tier: EscalationTier): string | null => {
  if (!Number.isInteger(tier.delayMinutes) || tier.delayMinutes < 0) {
    return 'The wait must be a whole number of minutes.';
  }
  if (tier.delayMinutes > MAX_DELAY_MINUTES) return 'The wait can be at most 24 hours (1440 min).';
  if (tier.targets.length === 0) return 'Add someone to notify at this step.';
  if (!tier.targets.every(isTargetComplete)) return 'Pick a channel or rotation for every target.';
  return null;
};

interface UseEscalationPolicyFormParams {
  open: boolean;
  policy: EscalationPolicy | null;
  policies: EscalationPolicy[];
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  onSubmit: (payload: CreateEscalationPolicyPayload) => Promise<unknown>;
  onOpenChange: (open: boolean) => void;
}

/**
 * Form state, validation and the live timeline of the escalation policy
 * dialog. Step order is the position in the list (the API wants unique
 * orders, so the user never types one), and each wait counts from the step
 * before — the timeline adds them up into "after N min".
 */
export const useEscalationPolicyForm = ({
  open,
  policy,
  policies,
  rules,
  notifications,
  schedules,
  onSubmit,
  onOpenChange,
}: UseEscalationPolicyFormParams) => {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(policy ? toForm(policy) : emptyForm());
    setSubmitted(false);
  }, [open, policy]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  const patchTier = (index: number, values: Partial<EscalationTier>) =>
    setForm((current) => ({
      ...current,
      tiers: current.tiers.map((tier, position) =>
        position === index ? { ...tier, ...values } : tier
      ),
    }));

  const patchTarget = (tierIndex: number, targetIndex: number, values: Partial<EscalationTarget>) =>
    setForm((current) => ({
      ...current,
      tiers: current.tiers.map((tier, position) =>
        position === tierIndex
          ? {
              ...tier,
              targets: tier.targets.map((target, index) =>
                index === targetIndex ? { ...target, ...values } : target
              ),
            }
          : tier
      ),
    }));

  const addTier = () =>
    setForm((current) => ({
      ...current,
      tiers: [
        ...current.tiers,
        { order: current.tiers.length + 1, delayMinutes: 10, targets: [{ variant: 'on_call' }] },
      ],
    }));

  const removeTier = (index: number) =>
    setForm((current) => ({
      ...current,
      tiers: current.tiers.filter((_, position) => position !== index),
    }));

  const moveTier = (index: number, direction: -1 | 1) =>
    setForm((current) => {
      const to = index + direction;
      if (to < 0 || to >= current.tiers.length) return current;
      const tiers = [...current.tiers];
      [tiers[index], tiers[to]] = [tiers[to], tiers[index]];
      return { ...current, tiers };
    });

  const addTarget = (tierIndex: number) =>
    patchTier(tierIndex, {
      targets: [...form.tiers[tierIndex].targets, { variant: 'notification' }],
    });

  const removeTarget = (tierIndex: number, targetIndex: number) =>
    patchTier(tierIndex, {
      targets: form.tiers[tierIndex].targets.filter((_, position) => position !== targetIndex),
    });

  const errors = {
    name: !form.name.trim()
      ? 'Give the policy a name — rules pick it by name.'
      : form.name.trim().length > 255
        ? 'Keep the name under 255 characters.'
        : null,
    tiers: form.tiers.map(tierError),
    repeat:
      !Number.isInteger(form.repeatTimes) || form.repeatTimes < 0 || form.repeatTimes > MAX_REPEATS
        ? `Use a whole number from 0 to ${MAX_REPEATS}.`
        : null,
  };
  const isValid = !errors.name && !errors.repeat && errors.tiers.every((error) => !error);

  // Orders follow the visible position, so they are always unique and gap-free.
  const tiers = form.tiers.map((tier, index) => ({ ...tier, order: index + 1 }));

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSubmitted(true);
    if (!isValid) return;

    try {
      await onSubmit({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        isDefault: form.isDefault,
        repeatTimes: form.repeatTimes,
        tiers,
      });
      onOpenChange(false);
    } catch {
      // The mutation already toasted the API's message; keep the dialog open to fix it.
    }
  };

  const offsets = tierOffsets({ tiers });
  const timeline = tiers.map((tier, index) => ({
    when: describeTierTiming(offsets[index]),
    who:
      joinAnd(tier.targets.map((target) => describeTarget(target, notifications, schedules))) ||
      'nobody yet',
  }));
  const totalMinutes = offsets[offsets.length - 1] ?? 0;

  const currentDefault = policies.find((entry) => entry.isDefault && entry.id !== policy?.id);
  const usedBy = policy ? rules.filter((rule) => rule.escalationPolicyId === policy.id) : [];

  return {
    form,
    patch,
    patchTier,
    patchTarget,
    addTier,
    removeTier,
    moveTier,
    addTarget,
    removeTarget,
    offsets,
    errors: {
      name: submitted ? errors.name : null,
      tiers: submitted ? errors.tiers : errors.tiers.map(() => null),
      repeat: submitted ? errors.repeat : null,
    },
    handleSubmit,
    preview: {
      name: form.name.trim(),
      description: form.description.trim(),
      isDefault: form.isDefault,
      replacesDefault: form.isDefault && currentDefault ? currentDefault.name : null,
      timeline,
      repeatTimes: Math.max(0, Math.min(MAX_REPEATS, form.repeatTimes || 0)),
      span: formatMinutes(totalMinutes),
      usedBy: usedBy.map((rule) => rule.name),
      scene: { tierCount: tiers.length, repeats: form.repeatTimes > 0 },
    },
  };
};
