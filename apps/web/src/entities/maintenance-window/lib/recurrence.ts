import type { MaintenanceWindow } from '../model/types';

export interface WeekdayOption {
  value: number; // 0 = Sunday … 6 = Saturday
  label: string;
  short: string;
}

export const WEEKDAYS: WeekdayOption[] = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];

const weekdayLabel = (value: number, form: 'label' | 'short' = 'label'): string =>
  WEEKDAYS.find((day) => day.value === value)?.[form] ?? '';

const ordinal = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

/** Short human description of a window's schedule, for list rows and summaries. */
export const describeRecurrence = (
  window: Pick<
    MaintenanceWindow,
    | 'recurrence'
    | 'recurrenceInterval'
    | 'recurrenceWeekdays'
    | 'recurrenceMonthDay'
    | 'startTime'
    | 'endTime'
  >
): string => {
  if (window.recurrence === 'once') return 'One-time';

  const time =
    window.startTime && window.endTime ? `, ${window.startTime}–${window.endTime}` : '';

  if (window.recurrence === 'weekly') {
    const days = (window.recurrenceWeekdays ?? [])
      .slice()
      .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
      .map((d) => weekdayLabel(d, 'short'))
      .join(', ');
    const every =
      window.recurrenceInterval > 1 ? `Every ${window.recurrenceInterval} weeks` : 'Weekly';
    return `${every}${days ? ` on ${days}` : ''}${time}`;
  }

  // monthly
  const every =
    window.recurrenceInterval > 1 ? `Every ${window.recurrenceInterval} months` : 'Monthly';
  const day = window.recurrenceMonthDay ? ` on the ${ordinal(window.recurrenceMonthDay)}` : '';
  return `${every}${day}${time}`;
};
