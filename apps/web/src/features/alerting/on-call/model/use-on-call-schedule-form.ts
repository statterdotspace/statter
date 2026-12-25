'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  onCallRotationVariantHint,
  upcomingOnCallShifts,
  type CreateOnCallSchedulePayload,
  type OnCallParticipant,
  type OnCallRotationVariant,
  type OnCallSchedule,
} from '@/entities/on-call-schedule';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import {
  createDateFormatter,
  isValidTimezone,
  listTimezones,
  parseInTimezone,
  timezoneOffsetLabel,
  useDateFormatter,
  type DateFormatter,
} from '@/shared/lib/date';
import { useAssignableMembers } from './use-assignable-members';

interface FormState {
  name: string;
  variant: OnCallRotationVariant;
  timezone: string;
  handoffTime: string;
  startsAt: string;
  participants: OnCallParticipant[];
  enabled: boolean;
}

const PREVIEW_SHIFTS = 4;

const emptyForm = (formatter: DateFormatter): FormState => ({
  name: '',
  variant: 'weekly',
  // The user's own zone is right far more often than UTC.
  timezone: formatter.timezone,
  handoffTime: '09:00',
  startsAt: formatter.toDateTimeInput(new Date()),
  participants: [],
  enabled: true,
});

const toForm = (schedule: OnCallSchedule): FormState => ({
  name: schedule.name,
  variant: schedule.variant,
  timezone: schedule.timezone,
  handoffTime: schedule.handoffTime,
  // The anchor is shown on the schedule's own clock, not the viewer's.
  startsAt: createDateFormatter(schedule.timezone).toDateTimeInput(schedule.startsAt),
  participants: schedule.participants,
  enabled: schedule.enabled,
});

interface UseOnCallScheduleFormParams {
  open: boolean;
  schedule: OnCallSchedule | null;
  policies: EscalationPolicy[];
  onSubmit: (payload: CreateOnCallSchedulePayload) => Promise<unknown>;
  onOpenChange: (open: boolean) => void;
}

/**
 * Form state, validation and the live "who's on call when" preview of the
 * rotation dialog. Shifts are counted from "Starts at" in the rotation's own
 * zone — the same arithmetic the API pages people with.
 */
export const useOnCallScheduleForm = ({
  open,
  schedule,
  policies,
  onSubmit,
  onOpenChange,
}: UseOnCallScheduleFormParams) => {
  const formatter = useDateFormatter();
  const [form, setForm] = useState<FormState>(() => emptyForm(formatter));
  const [submitted, setSubmitted] = useState(false);
  const { members, emailFor, badgeFor } = useAssignableMembers(open);

  useEffect(() => {
    if (!open) return;
    setForm(schedule ? toForm(schedule) : emptyForm(formatter));
    setSubmitted(false);
  }, [open, schedule, formatter]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  const available = members.filter(
    (member) => !form.participants.some((participant) => participant.userId === member.userId)
  );

  const addParticipant = (userId: string) =>
    patch({ participants: [...form.participants, { userId }] });

  const removeParticipant = (userId: string) =>
    patch({
      participants: form.participants.filter((participant) => participant.userId !== userId),
    });

  const moveParticipant = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (to < 0 || to >= form.participants.length) return;
    const participants = [...form.participants];
    [participants[index], participants[to]] = [participants[to], participants[index]];
    patch({ participants });
  };

  // ~400 zones, each needing an `Intl` lookup for its offset — build once.
  const timezoneOptions = useMemo(
    () =>
      listTimezones().map((zone) => {
        const offset = timezoneOffsetLabel(zone);
        return {
          value: zone,
          label: offset ? `${zone} (${offset})` : zone,
          keywords: zone.replace(/[_/]/g, ' '),
        };
      }),
    []
  );

  const anchor = isValidTimezone(form.timezone)
    ? parseInTimezone(form.startsAt, form.timezone)
    : null;

  const errors = {
    name: !form.name.trim()
      ? 'Give the rotation a name — escalation policies pick it by name.'
      : form.name.trim().length > 255
        ? 'Keep the name under 255 characters.'
        : null,
    timezone: isValidTimezone(form.timezone) ? null : 'Pick a timezone from the list.',
    startsAt: anchor ? null : 'Pick the date and time the first shift starts.',
    participants: form.participants.length ? null : 'Add at least one person to take the pager.',
  };
  const isValid = Object.values(errors).every((error) => !error);

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSubmitted(true);
    if (!isValid || !anchor) return;

    try {
      await onSubmit({
        name: form.name.trim(),
        variant: form.variant,
        timezone: form.timezone,
        handoffTime: form.handoffTime,
        // The anchor is wall-clock time in the rotation's own zone.
        startsAt: anchor.toISOString(),
        participants: form.participants,
        enabled: form.enabled,
      });
      onOpenChange(false);
    } catch {
      // The mutation already toasted the API's message; keep the dialog open to fix it.
    }
  };

  // Shift times are shown on the rotation's clock, which is what people agree on.
  const rotationClock = createDateFormatter(
    isValidTimezone(form.timezone) ? form.timezone : formatter.timezone
  );
  const now = new Date();
  const shifts = anchor
    ? upcomingOnCallShifts(
        {
          variant: form.variant,
          startsAt: anchor.toISOString(),
          participantCount: form.participants.length,
        },
        now,
        PREVIEW_SHIFTS
      )
    : [];
  const current = shifts[0] && shifts[0].startsAt <= now ? shifts[0] : null;

  const startClock = anchor ? rotationClock.time(anchor) : null;
  const handoffMismatch =
    form.variant !== 'follow_the_sun' && startClock !== null && startClock !== form.handoffTime
      ? startClock
      : null;

  const usedBy = schedule
    ? policies.filter((policy) =>
        policy.tiers.some((tier) =>
          tier.targets.some(
            (target) => target.variant === 'on_call' && target.scheduleId === schedule.id
          )
        )
      )
    : [];

  return {
    form,
    patch,
    members,
    available,
    emailFor,
    badgeFor,
    addParticipant,
    removeParticipant,
    moveParticipant,
    timezoneOptions,
    variantHint: onCallRotationVariantHint[form.variant],
    errors: {
      name: submitted ? errors.name : null,
      timezone: submitted ? errors.timezone : null,
      startsAt: submitted ? errors.startsAt : null,
      participants: submitted ? errors.participants : null,
    },
    handleSubmit,
    preview: {
      name: form.name.trim(),
      enabled: form.enabled,
      timezone: rotationClock.timezone,
      current: current
        ? {
            email: emailFor(form.participants[current.participantIndex].userId),
            until: rotationClock.monthDayTime(current.endsAt),
          }
        : null,
      startsLater: anchor && anchor > now ? rotationClock.monthDayTime(anchor) : null,
      next: shifts
        .filter((shift) => shift !== current)
        .slice(0, 3)
        .map((shift) => ({
          email: emailFor(form.participants[shift.participantIndex].userId),
          from: rotationClock.monthDayTime(shift.startsAt),
        })),
      handoffMismatch,
      usedBy: usedBy.map((policy) => policy.name),
      scene: {
        participantCount: form.participants.length,
        activeIndex: current?.participantIndex ?? (shifts[0] ? 0 : -1),
        enabled: form.enabled,
      },
    },
  };
};
