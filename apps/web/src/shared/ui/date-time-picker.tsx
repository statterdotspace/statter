'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';
import { Calendar } from './calendar';
import { Input } from './input';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

interface DateTimePickerProps {
  /** Value in `YYYY-MM-DDTHH:mm` local format (same as `<input type="datetime-local">`). */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  align?: 'start' | 'center' | 'end';
  className?: string;
}

const pad = (n: number): string => String(n).padStart(2, '0');

const parseLocalInput = (value: string): Date | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const toLocalInput = (date: Date, time: string): string => {
  const [hours = '00', minutes = '00'] = time.split(':');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${hours}:${minutes}`;
};

export const DateTimePicker = ({
  value,
  onChange,
  id,
  placeholder = 'Select date',
  align = 'start',
  className,
}: DateTimePickerProps) => {
  const [open, setOpen] = React.useState(false);
  const date = parseLocalInput(value);
  const time = value ? value.slice(11, 16) : '00:00';

  const handleSelect = (next: Date | undefined) => {
    if (!next) return;
    onChange(toLocalInput(next, time || '00:00'));
  };

  const handleTimeChange = (nextTime: string) => {
    onChange(toLocalInput(date ?? new Date(), nextTime || '00:00'));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            className={cn(
              'w-full justify-start gap-2 px-3 font-normal',
              !date && 'text-muted-foreground',
              className
            )}
          />
        }
      >
        <CalendarIcon className="size-4 text-neutral-500" />
        {date ? format(date, 'LLL d, y • HH:mm') : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={handleSelect}
          className="p-3"
        />
        <div className="flex items-center gap-2 border-t p-3">
          <span className="text-sm text-neutral-600">Time</span>
          <Input
            type="time"
            value={time}
            onChange={(event) => handleTimeChange(event.target.value)}
            className="w-32"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
};
