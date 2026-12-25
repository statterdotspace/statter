'use client';

import type { UseFormReturn } from 'react-hook-form';
import {
  describeRecurrence,
  getMaintenanceWindowPhase,
  maintenancePhaseMeta,
  maintenanceRecurrenceIcon,
  maintenanceRecurrenceLabel,
  type CreateMaintenanceWindowForm,
  type MaintenanceWindowPhase,
} from '@/entities/maintenance-window';
import { useDateFormatter } from '@/shared/lib/date';
import { maintenanceFormToPayload } from './mapping';
import { useMaintenanceMonitorOptions } from './use-maintenance-monitor-options';

const MINUTES_PER_DAY = 24 * 60;

/** `HH:mm` (or the time part of a `datetime-local` value) → minutes since midnight. */
const toMinutes = (value: string): number | null => {
  const match = /(\d{2}):(\d{2})$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/**
 * What the live preview shows while the form is being filled: the phase the
 * window would be in right now, its schedule in words, scope and reach, plus
 * the inputs of the isometric scene (calendar days, the arc on the clock).
 */
export const useMaintenancePreview = (form: UseFormReturn<CreateMaintenanceWindowForm>) => {
  const formatter = useDateFormatter();
  const { monitors } = useMaintenanceMonitorOptions();
  const values = form.watch();
  const isOnce = values.recurrence === 'once';

  const payload = maintenanceFormToPayload(values, formatter.timezone);
  const hasValidStart = Boolean(payload.startsAt) && !Number.isNaN(Date.parse(payload.startsAt));

  const phase: MaintenanceWindowPhase = hasValidStart
    ? getMaintenanceWindowPhase({
        startsAt: payload.startsAt,
        endsAt: payload.endsAt ?? null,
        recurrence: payload.recurrence,
        recurrenceInterval: payload.recurrenceInterval ?? 1,
        recurrenceWeekdays: payload.recurrenceWeekdays ?? null,
        recurrenceMonthDay: payload.recurrenceMonthDay ?? null,
        startTime: payload.startTime ?? null,
        endTime: payload.endTime ?? null,
        timezone: payload.timezone ?? null,
      })
    : 'scheduled';

  const startMinutes = toMinutes(isOnce ? values.startsAt : values.startTime) ?? 0;
  const durationMinutes = isOnce
    ? Math.max(0, (Date.parse(values.endsAt) - Date.parse(values.startsAt)) / 60_000) || 0
    : Math.max(0, (toMinutes(values.endTime) ?? 0) - startMinutes);

  const schedule = isOnce
    ? hasValidStart
      ? `${formatter.monthDayTime(payload.startsAt)} → ${formatter.monthDayTime(payload.endsAt)}`
      : 'Pick a start and an end'
    : describeRecurrence({
        recurrence: values.recurrence,
        recurrenceInterval: values.interval,
        recurrenceWeekdays: values.weekdays,
        recurrenceMonthDay: values.monthDay,
        startTime: values.startTime,
        endTime: values.endTime,
      });

  const scopeLabel = values.monitorId
    ? (monitors.find((monitor) => monitor.id === values.monitorId)?.name ?? 'One monitor')
    : 'All monitors in the workspace';

  return {
    name: values.name,
    description: values.description,
    phase,
    phaseMeta: maintenancePhaseMeta[phase],
    recurrenceLabel: maintenanceRecurrenceLabel[values.recurrence],
    RecurrenceIcon: maintenanceRecurrenceIcon[values.recurrence],
    schedule,
    timezone: formatter.timezone,
    scopeLabel,
    isWorkspaceWide: !values.monitorId,
    publishToStatusPages: values.publishToStatusPages,
    scene: {
      phase,
      recurrence: values.recurrence,
      weekdays: values.weekdays,
      monthDay: values.monthDay,
      startMinutes,
      durationMinutes: Math.min(durationMinutes, MINUTES_PER_DAY),
    },
  };
};
