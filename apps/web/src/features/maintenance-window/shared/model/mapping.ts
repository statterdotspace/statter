import { addHours } from 'date-fns';
import { isoToLocalInput, localInputToIso } from '@/entities/maintenance-window';
import type {
  CreateMaintenanceWindowForm,
  CreateMaintenanceWindowPayload,
  MaintenanceWindow,
} from '@/entities/maintenance-window';
import { createDateFormatter } from '@/shared/lib/date';

/**
 * Defaults for a brand-new maintenance window (one-off, starting now). Every
 * wall-clock value is written in the user's own zone, so "now" in the form is
 * the time they actually see on their clock.
 */
export const buildMaintenanceDefaults = (timezone?: string | null): CreateMaintenanceWindowForm => {
  const formatter = createDateFormatter(timezone);
  const now = new Date();
  const inOneHour = addHours(now, 1);

  return {
    name: '',
    description: '',
    monitorId: '',
    publishToStatusPages: true,
    recurrence: 'once',
    startsAt: isoToLocalInput(now.toISOString(), formatter.timezone),
    endsAt: isoToLocalInput(inOneHour.toISOString(), formatter.timezone),
    anchorDate: formatter.pattern(now, 'dateInput', ''),
    startTime: '02:00',
    endTime: '04:00',
    interval: 1,
    weekdays: [Number(formatter.pattern(now, 'i', '1')) % 7],
    monthDay: Number(formatter.pattern(now, 'd', '1')),
  };
};

/** Map the flat form values into the API create/update payload. */
export const maintenanceFormToPayload = (
  values: CreateMaintenanceWindowForm,
  timezone?: string | null
): CreateMaintenanceWindowPayload => {
  const formatter = createDateFormatter(timezone);
  const base = {
    name: values.name,
    description: values.description || undefined,
    monitorId: values.monitorId ? values.monitorId : undefined,
    publishToStatusPages: values.publishToStatusPages,
  };

  if (values.recurrence === 'once') {
    return {
      ...base,
      recurrence: 'once',
      startsAt: localInputToIso(values.startsAt, formatter.timezone),
      endsAt: localInputToIso(values.endsAt, formatter.timezone),
    };
  }

  const payload: CreateMaintenanceWindowPayload = {
    ...base,
    recurrence: values.recurrence,
    startsAt: localInputToIso(`${values.anchorDate}T${values.startTime}`, formatter.timezone),
    recurrenceInterval: values.interval,
    startTime: values.startTime,
    endTime: values.endTime,
    // The recurrence rule is evaluated server-side in the zone it was authored.
    timezone: formatter.timezone,
  };

  if (values.recurrence === 'weekly') payload.recurrenceWeekdays = values.weekdays;
  if (values.recurrence === 'monthly') payload.recurrenceMonthDay = values.monthDay;

  return payload;
};

/** Reverse map an existing window into flat form values for the edit form. */
export const maintenanceWindowToForm = (
  window: MaintenanceWindow,
  timezone?: string | null
): CreateMaintenanceWindowForm => {
  // A recurring window keeps its own zone; a one-off is shown in the user's.
  const formatter = createDateFormatter(
    window.recurrence !== 'once' ? (window.timezone ?? timezone) : timezone
  );

  const startsAtLocal = isoToLocalInput(window.startsAt, formatter.timezone);
  const anchorDate = formatter.pattern(window.startsAt, 'dateInput', '');
  const anchorDay = Number(formatter.pattern(window.startsAt, 'd', '1'));
  const anchorWeekday = Number(formatter.pattern(window.startsAt, 'i', '1')) % 7;

  const base = {
    name: window.name,
    description: window.description ?? '',
    monitorId: window.monitorId ?? '',
    publishToStatusPages: window.publishToStatusPages,
  };

  if (window.recurrence === 'once') {
    const fallbackEnd = addHours(new Date(window.startsAt), 1).toISOString();
    return {
      ...base,
      recurrence: 'once',
      startsAt: startsAtLocal,
      endsAt: isoToLocalInput(window.endsAt ?? fallbackEnd, formatter.timezone),
      // Unused for one-off, but the form fields still need valid values.
      anchorDate,
      startTime: '02:00',
      endTime: '04:00',
      interval: 1,
      weekdays: [anchorWeekday],
      monthDay: anchorDay,
    };
  }

  return {
    ...base,
    recurrence: window.recurrence,
    // Unused for recurring, kept valid so the form stays consistent.
    startsAt: startsAtLocal,
    endsAt: isoToLocalInput(
      addHours(new Date(window.startsAt), 1).toISOString(),
      formatter.timezone
    ),
    anchorDate,
    startTime: window.startTime ?? '02:00',
    endTime: window.endTime ?? '04:00',
    interval: window.recurrenceInterval || 1,
    weekdays: window.recurrenceWeekdays ?? [anchorWeekday],
    monthDay: window.recurrenceMonthDay ?? anchorDay,
  };
};
