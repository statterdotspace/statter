import {
  isoToLocalInput,
  localInputToIso,
} from '@/entities/maintenance-window';
import type {
  CreateMaintenanceWindowForm,
  CreateMaintenanceWindowPayload,
  MaintenanceWindow,
} from '@/entities/maintenance-window';

const pad = (n: number) => String(n).padStart(2, '0');
const dateToYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const localTimezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Defaults for a brand-new maintenance window (one-off, starting now). */
export const buildMaintenanceDefaults = (): CreateMaintenanceWindowForm => {
  const now = new Date();
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);
  return {
    name: '',
    description: '',
    monitorId: '',
    recurrence: 'once',
    startsAt: isoToLocalInput(now.toISOString()),
    endsAt: isoToLocalInput(inOneHour.toISOString()),
    anchorDate: dateToYmd(now),
    startTime: '02:00',
    endTime: '04:00',
    interval: 1,
    weekdays: [now.getDay()],
    monthDay: now.getDate(),
  };
};

/** Map the flat form values into the API create/update payload. */
export const maintenanceFormToPayload = (
  values: CreateMaintenanceWindowForm
): CreateMaintenanceWindowPayload => {
  const base = {
    name: values.name,
    description: values.description || undefined,
    monitorId: values.monitorId ? values.monitorId : undefined,
  };

  if (values.recurrence === 'once') {
    return {
      ...base,
      recurrence: 'once',
      startsAt: localInputToIso(values.startsAt),
      endsAt: localInputToIso(values.endsAt),
    };
  }

  const payload: CreateMaintenanceWindowPayload = {
    ...base,
    recurrence: values.recurrence,
    startsAt: localInputToIso(`${values.anchorDate}T${values.startTime}`),
    recurrenceInterval: values.interval,
    startTime: values.startTime,
    endTime: values.endTime,
    timezone: localTimezone(),
  };

  if (values.recurrence === 'weekly') payload.recurrenceWeekdays = values.weekdays;
  if (values.recurrence === 'monthly') payload.recurrenceMonthDay = values.monthDay;

  return payload;
};

/** Reverse map an existing window into flat form values for the edit form. */
export const maintenanceWindowToForm = (
  window: MaintenanceWindow
): CreateMaintenanceWindowForm => {
  const startsAtLocal = isoToLocalInput(window.startsAt);
  const anchorDate = startsAtLocal.slice(0, 10);
  const anchorDay = new Date(window.startsAt).getDate();
  const anchorWeekday = new Date(window.startsAt).getDay();

  const base = {
    name: window.name,
    description: window.description ?? '',
    monitorId: window.monitorId ?? '',
  };

  if (window.recurrence === 'once') {
    const start = new Date(window.startsAt);
    const fallbackEnd = new Date(start.getTime() + 60 * 60 * 1000);
    return {
      ...base,
      recurrence: 'once',
      startsAt: startsAtLocal,
      endsAt: isoToLocalInput(window.endsAt ?? fallbackEnd.toISOString()),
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
    endsAt: isoToLocalInput(new Date(new Date(window.startsAt).getTime() + 3600_000).toISOString()),
    anchorDate,
    startTime: window.startTime ?? '02:00',
    endTime: window.endTime ?? '04:00',
    interval: window.recurrenceInterval || 1,
    weekdays: window.recurrenceWeekdays ?? [anchorWeekday],
    monthDay: window.recurrenceMonthDay ?? anchorDay,
  };
};
