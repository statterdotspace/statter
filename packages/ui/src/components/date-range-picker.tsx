'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { cn } from '../lib/utils';
import {
  DATE_RANGE_PRESETS,
  dateRangePresetLabel,
  makeDateRangeValue,
  type DateRangePresetKey,
  type DateRangeValue,
} from '../lib/date-range';
import { Button } from './button';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  align?: 'start' | 'center' | 'end';
  className?: string;
}

const triggerLabel = (value: DateRangeValue): string => {
  if (value.preset !== 'custom') return dateRangePresetLabel(value.preset);
  return `${format(value.from, 'LLL d, y')} – ${format(value.to, 'LLL d, y')}`;
};

export const DateRangePicker = ({
  value,
  onChange,
  align = 'end',
  className,
}: DateRangePickerProps) => {
  const [open, setOpen] = React.useState(false);
  const [range, setRange] = React.useState<DateRange | undefined>({
    from: value.from,
    to: value.to,
  });

  React.useEffect(() => {
    setRange({ from: value.from, to: value.to });
  }, [value.from, value.to]);

  const handlePreset = (key: DateRangePresetKey) => {
    if (key === 'custom') return;
    onChange(makeDateRangeValue(key));
    setOpen(false);
  };

  const handleCalendar = (next: DateRange | undefined) => {
    setRange(next);
    if (next?.from && next?.to) {
      onChange({ preset: 'custom', from: next.from, to: next.to });
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size="lg"
            variant="outline"
            className={cn('justify-start gap-2 px-3 font-normal', className)}
          />
        }
      >
        <CalendarIcon className="size-4 text-neutral-500" />
        {triggerLabel(value)}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <div className="flex flex-col sm:flex-row">
          <Calendar
            mode="range"
            defaultMonth={value.from}
            selected={range}
            onSelect={handleCalendar}
            numberOfMonths={2}
            className="p-3"
          />
          <div className="flex flex-row flex-wrap gap-1 border-t p-2 sm:w-44 sm:flex-col sm:flex-nowrap sm:border-l sm:border-t-0">
            {DATE_RANGE_PRESETS.filter((p) => p.key !== 'custom').map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => handlePreset(preset.key)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-100',
                  value.preset === preset.key && 'bg-neutral-100 font-medium text-neutral-900'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
