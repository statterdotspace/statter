'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@statter/ui/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@statter/ui/components/popover';
import { Skeleton } from '@statter/ui/components/skeleton';
import { cn } from '@/shared/lib/utils';
import { fieldEmptyValue, isFieldActive, type FilterField } from './types';

interface FilterChipsProps {
  fields: readonly FilterField[];
  onChange?: () => void;
}

const FilterChip = ({ field, onChange }: { field: FilterField; onChange?: () => void }) => {
  const [open, setOpen] = useState(false);
  const isLoading = field.loading && field.items[field.value] === undefined;
  const valueLabel = field.items[field.value] ?? field.value;

  const clear = () => {
    field.onChange(fieldEmptyValue(field));
    onChange?.();
  };

  return (
    <div className="flex h-8 items-center overflow-hidden rounded-lg border border-border bg-background text-sm">
      <span className="flex [&>svg]:size-4 items-center gap-1.5 px-2.5 text-muted-foreground">
        {field.icon}
        {field.label}
      </span>
      <span className="self-stretch border-l border-border" />
      <span className="px-2 text-muted-foreground">{field.operator ?? 'is'}</span>
      <span className="self-stretch border-l border-border" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          disabled={isLoading}
          className={cn(
            'flex items-center gap-1.5 px-2.5 font-medium outline-none',
            'hover:bg-muted focus-visible:bg-muted self-stretch'
          )}
        >
          {isLoading ? <Skeleton className="h-3.5 w-12 rounded-sm" /> : valueLabel}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-52 p-0" sideOffset={6}>
          <Command>
            <CommandInput autoFocus placeholder={`${field.label}...`} />
            <CommandList>
              <CommandEmpty>No results.</CommandEmpty>
              <CommandGroup>
                {Object.entries(field.items)
                  .filter(([value]) => value !== fieldEmptyValue(field))
                  .map(([value, label]) => (
                    <CommandItem
                      key={value}
                      value={label}
                      data-checked={field.value === value}
                      onSelect={() => {
                        field.onChange(value);
                        onChange?.();
                        setOpen(false);
                      }}
                    >
                      {label}
                    </CommandItem>
                  ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <span className="self-stretch border-l border-border" />
      <button
        type="button"
        aria-label={`Remove ${field.label} filter`}
        onClick={clear}
        className="flex h-full items-center px-2 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
};

const FilterChips = ({ fields, onChange }: FilterChipsProps) => {
  const active = fields.filter(isFieldActive);

  if (active.length === 0) return null;

  const clearAll = () => {
    active.forEach((field) => field.onChange(fieldEmptyValue(field)));
    onChange?.();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {active.map((field) => (
        <FilterChip key={field.id} field={field} onChange={onChange} />
      ))}
      <button
        type="button"
        onClick={clearAll}
        className="ml-auto flex items-center gap-1.5 px-1 text-sm text-muted-foreground outline-none hover:text-foreground"
      >
        Clear Filters
        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] leading-none">
          ESC
        </kbd>
      </button>
    </div>
  );
};

export { FilterChips };
