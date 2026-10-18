'use client';

import type { ReactNode } from 'react';
import { ArrowUpDown, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@statter/ui/components/popover';
import { Separator } from '@statter/ui/components/separator';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { cn } from '@/shared/lib/utils';
import type { FilterField } from './types';

export interface DisplayViewOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

export interface DisplayViewConfig {
  value: string;
  onChange: (value: string) => void;
  options: readonly DisplayViewOption[];
}

export interface DisplayPropertyOption {
  value: string;
  label: string;
  /** Always on and not offered as a toggle (the row's identity column). */
  locked?: boolean;
}

export interface DisplayPropertiesConfig {
  options: readonly DisplayPropertyOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  label?: string;
}

interface DisplayMenuProps {
  /** Ordering / view settings, each rendered as a labelled select. */
  fields?: readonly FilterField[];
  /** Cards vs rows (or any small set), drawn as a segmented control. */
  view?: DisplayViewConfig;
  /** Toggleable columns/properties, drawn as a wrap of pills. */
  displayProperties?: DisplayPropertiesConfig;
  onChange?: () => void;
}

/** A display field sits at its default when it holds its first option's value. */
const isDisplayDefault = (field: FilterField): boolean =>
  field.value === Object.keys(field.items)[0];

/**
 * The "Display" trigger and its settings panel: view mode, ordering, a toggle
 * and the property pills. Every section is optional, so a list that only sorts
 * shows just the ordering row while monitors show the full panel.
 */
const DisplayMenu = ({ fields = [], view, displayProperties, onChange }: DisplayMenuProps) => {
  const changed =
    fields.some((field) => !isDisplayDefault(field)) ||
    (view ? view.value !== view.options[0]?.value : false);

  const sections: ReactNode[] = [];

  if (view) {
    sections.push(
      <div key="view" className="grid grid-cols-2 gap-2">
        {view.options.map((option) => {
          const selected = view.value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                if (!selected) {
                  view.onChange(option.value);
                  onChange?.();
                }
              }}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-sm outline-none transition-colors',
                selected
                  ? 'border-border bg-muted text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-muted/50'
              )}
            >
              <span className="[&_svg]:size-5">{option.icon}</span>
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (fields.length > 0) {
    sections.push(
      <div key="ordering" className="space-y-2">
        {fields.map((field) => (
          <div key={field.id} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              {field.icon ?? <ArrowUpDown className="size-4" />}
              {field.label}
            </span>
            <Select
              items={field.items}
              value={field.value}
              disabled={field.disabled}
              onValueChange={(value) => {
                if (value === null) return;
                field.onChange(value);
                onChange?.();
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="min-w-fit">
                <SelectGroup>
                  {Object.entries(field.items).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    );
  }

  if (displayProperties && displayProperties.options.length > 0) {
    const active = new Set(displayProperties.value);
    const toggle = (value: string) => {
      const next = new Set(active);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      displayProperties.onChange(
        displayProperties.options
          .filter((option) => option.locked || next.has(option.value))
          .map((option) => option.value)
      );
      onChange?.();
    };

    sections.push(
      <div key="properties" className="space-y-2">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {displayProperties.label ?? 'Display properties'}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {displayProperties.options.map((option) => {
            const on = option.locked || active.has(option.value);
            return (
              <button
                key={option.value}
                type="button"
                disabled={option.locked}
                onClick={() => toggle(option.value)}
                className={cn(
                  'rounded-md border px-2 py-1 text-xs transition-colors outline-none',
                  on
                    ? 'border-border bg-muted text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-muted/50',
                  option.locked && 'cursor-default opacity-70'
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (sections.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger
        render={<Button size="lg" variant="outline" className="gap-1.5 font-normal" />}
      >
        <span className="relative flex">
          <SlidersHorizontal className="size-4" />
          {changed ? (
            <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary ring-2 ring-background" />
          ) : null}
        </span>
        Display
        <ChevronDown className="chevron size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-0 p-0" sideOffset={6}>
        {sections.map((section, index) => (
          <div key={index}>
            {index > 0 ? <Separator /> : null}
            <div className="p-3">{section}</div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
};

export { DisplayMenu };
