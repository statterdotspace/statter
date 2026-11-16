'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import {
  WEEKDAYS,
  describeRecurrence,
  type MaintenanceRecurrence,
} from '@/entities/maintenance-window';
import { DATE_PATTERNS } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { Button } from '@statter/ui/components/button';
import { Calendar } from '@statter/ui/components/calendar';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import { Popover, PopoverContent, PopoverTrigger } from '@statter/ui/components/popover';

export interface ScheduleValue {
  recurrence: MaintenanceRecurrence;
  /** One-off: absolute start/end as `datetime-local` strings (`YYYY-MM-DDTHH:mm`). */
  startsAt: string;
  endsAt: string;
  /** Recurring: anchor date `YYYY-MM-DD`, time-of-day range and rule details. */
  anchorDate: string;
  startTime: string;
  endTime: string;
  interval: number;
  weekdays: number[];
  monthDay: number;
}

interface MaintenanceSchedulePickerProps {
  id?: string;
  value: ScheduleValue;
  onChange: (value: ScheduleValue) => void;
}

const dateToYmd = (d: Date) => format(d, DATE_PATTERNS.dateInput);
const ymdToDate = (ymd: string): Date | undefined => {
  if (!ymd) return undefined;
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
};
const localInputToDate = (value: string): Date | undefined => {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};
const combine = (ymd: string, time: string) => `${ymd}T${time || '00:00'}`;

interface Preset {
  key: string;
  label: string;
  isActive: (v: ScheduleValue) => boolean;
  apply: (v: ScheduleValue) => ScheduleValue;
}

const buildPresets = (): Preset[] => [
  {
    key: 'once',
    label: 'Once',
    isActive: (v) => v.recurrence === 'once',
    apply: (v) => ({ ...v, recurrence: 'once' as const }),
  },
  ...WEEKDAYS.map((day) => ({
    key: `weekly-${day.value}`,
    label: `Every ${day.label}`,
    isActive: (v: ScheduleValue) =>
      v.recurrence === 'weekly' &&
      v.interval === 1 &&
      v.weekdays.length === 1 &&
      v.weekdays[0] === day.value,
    apply: (v: ScheduleValue) => ({
      ...v,
      recurrence: 'weekly' as const,
      interval: 1,
      weekdays: [day.value],
    }),
  })),
  {
    key: 'weekly-2',
    label: 'Every 2 weeks',
    isActive: (v) => v.recurrence === 'weekly' && v.interval === 2,
    apply: (v) => ({ ...v, recurrence: 'weekly' as const, interval: 2, weekdays: v.weekdays.slice(0, 1) }),
  },
  {
    key: 'weekly-3',
    label: 'Every 3 weeks',
    isActive: (v) => v.recurrence === 'weekly' && v.interval === 3,
    apply: (v) => ({ ...v, recurrence: 'weekly' as const, interval: 3, weekdays: v.weekdays.slice(0, 1) }),
  },
  {
    key: 'monthly',
    label: 'Monthly',
    isActive: (v) => v.recurrence === 'monthly',
    apply: (v) => ({ ...v, recurrence: 'monthly' as const, interval: 1 }),
  },
];

/**
 * The picker edits wall-clock values that are already expressed in the user's
 * zone, so these are formatted as-is — converting again would shift them twice.
 */
const triggerLabel = (v: ScheduleValue): string => {
  if (v.recurrence === 'once') {
    const start = localInputToDate(v.startsAt);
    const end = localInputToDate(v.endsAt);
    if (!start || !end) return 'Set schedule';
    return `${format(start, 'LLL d, HH:mm')} – ${format(end, 'LLL d, HH:mm')}`;
  }
  return describeRecurrence({
    recurrence: v.recurrence,
    recurrenceInterval: v.interval,
    recurrenceWeekdays: v.weekdays,
    recurrenceMonthDay: v.monthDay,
    startTime: v.startTime,
    endTime: v.endTime,
  });
};

export const MaintenanceSchedulePicker = ({
  id,
  value,
  onChange,
}: MaintenanceSchedulePickerProps) => {
  const [open, setOpen] = React.useState(false);
  const presets = React.useMemo(buildPresets, []);

  const onceRange: DateRange | undefined = React.useMemo(() => {
    const from = localInputToDate(value.startsAt);
    const to = localInputToDate(value.endsAt);
    return from ? { from, to } : undefined;
  }, [value.startsAt, value.endsAt]);

  const anchor = ymdToDate(value.anchorDate);

  const handlePreset = (preset: Preset) => {
    const next = preset.apply(value);
    // Seed the anchor day-of-month for monthly / anchor weekday for interval rules.
    if (next.recurrence === 'monthly' && anchor) {
      next.monthDay = anchor.getDate();
    }
    if (next.recurrence === 'weekly' && next.weekdays.length === 0 && anchor) {
      next.weekdays = [anchor.getDay()];
    }
    onChange(next);
  };

  const handleOnceRange = (range: DateRange | undefined) => {
    if (!range?.from) return;
    const to = range.to ?? range.from;
    onChange({
      ...value,
      startsAt: combine(dateToYmd(range.from), value.startTime),
      endsAt: combine(dateToYmd(to), value.endTime),
    });
  };

  const handleAnchor = (next: Date | undefined) => {
    if (!next) return;
    const patch: Partial<ScheduleValue> = { anchorDate: dateToYmd(next) };
    if (value.recurrence === 'monthly') patch.monthDay = next.getDate();
    if (value.recurrence === 'weekly' && value.weekdays.length === 0) {
      patch.weekdays = [next.getDay()];
    }
    onChange({ ...value, ...patch });
  };

  const toggleWeekday = (weekday: number) => {
    const set = new Set(value.weekdays);
    if (set.has(weekday)) set.delete(weekday);
    else set.add(weekday);
    onChange({ ...value, weekdays: Array.from(set).sort((a, b) => a - b) });
  };

  const setTime = (field: 'startTime' | 'endTime', time: string) => {
    const next = { ...value, [field]: time };
    // Keep the one-off datetime strings in sync with the time inputs.
    if (value.recurrence === 'once') {
      if (field === 'startTime' && onceRange?.from) {
        next.startsAt = combine(dateToYmd(onceRange.from), time);
      }
      if (field === 'endTime' && (onceRange?.to || onceRange?.from)) {
        next.endsAt = combine(dateToYmd((onceRange.to ?? onceRange.from) as Date), time);
      }
    }
    onChange(next);
  };

  const isOnce = value.recurrence === 'once';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            className="w-full justify-start gap-2 px-3 font-normal"
          />
        }
      >
        <CalendarIcon className="size-4 text-neutral-500" />
        <span className="truncate">{triggerLabel(value)}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 gap-0" align="start">
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-col gap-3 p-3">
            {isOnce ? (
              <Calendar
                mode="range"
                numberOfMonths={1}
                defaultMonth={onceRange?.from}
                selected={onceRange}
                onSelect={handleOnceRange}
              />
            ) : (
              <Calendar
                mode="single"
                defaultMonth={anchor}
                selected={anchor}
                onSelect={handleAnchor}
              />
            )}

            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="mw-start-time" className="text-xs text-neutral-500">
                  {isOnce ? 'Start time' : 'From'}
                </Label>
                <Input
                  id="mw-start-time"
                  type="time"
                  value={value.startTime}
                  onChange={(e) => setTime('startTime', e.target.value)}
                  className="w-28"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="mw-end-time" className="text-xs text-neutral-500">
                  {isOnce ? 'End time' : 'To'}
                </Label>
                <Input
                  id="mw-end-time"
                  type="time"
                  value={value.endTime}
                  onChange={(e) => setTime('endTime', e.target.value)}
                  className="w-28"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-row flex-wrap gap-1 overflow-y-auto border-t p-2 sm:w-48 sm:flex-col sm:flex-nowrap sm:border-t-0 sm:border-l">
            {presets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => handlePreset(preset)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-100',
                  preset.isActive(value) && 'bg-neutral-100 font-medium text-neutral-900'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        {value.recurrence === 'weekly' && (
          <div className="flex flex-col px-4 border-t py-3 gap-1.5">
            <Label className="text-xs text-neutral-500">Active weekdays</Label>
            <div className="flex flex-wrap gap-1">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleWeekday(day.value)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-xs transition-colors',
                    value.weekdays.includes(day.value)
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                  )}
                >
                  {day.short}
                </button>
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
