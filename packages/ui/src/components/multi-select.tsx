'use client';

import * as React from 'react';
import { Combobox as ComboboxPrimitive } from '@base-ui/react';
import { ChevronDownIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react';

import { cn } from '../lib/utils';
import {
  ComboboxRoot,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
} from './combobox';
import { InputGroup, InputGroupAddon, InputGroupInput } from './input-group';

export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  badgeClassName?: string;
}

export interface MultiSelectProps {
  options: MultiSelectOption[];
  value: string[];
  onValueChange: (value: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  contentClassName?: string;
  onCreateOption?: (query: string) => void;
  createOptionLabel?: (query: string) => React.ReactNode;
}

function MultiSelect({
  options,
  value,
  onValueChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No results.',
  disabled = false,
  id,
  className,
  contentClassName,
  onCreateOption,
  createOptionLabel,
}: MultiSelectProps) {
  const [query, setQuery] = React.useState('');
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);

  const optionByValue = React.useMemo(
    () => new Map(options.map((option) => [option.value, option])),
    [options]
  );
  const labelFor = (v: string) => optionByValue.get(v)?.label ?? v;
  const iconFor = (v: string) => optionByValue.get(v)?.icon ?? null;
  const badgeClassNameFor = (v: string) => optionByValue.get(v)?.badgeClassName;

  const itemValues = React.useMemo(() => options.map((option) => option.value), [options]);
  const selected = value.map((v) => ({
    value: v,
    label: labelFor(v),
    badgeClassName: badgeClassNameFor(v),
  }));

  return (
    <ComboboxRoot
      items={itemValues}
      multiple
      value={value}
      onValueChange={(next) => onValueChange((next ?? []) as string[])}
      onInputValueChange={(next) => setQuery(next)}
      filter={(item, itemQuery) =>
        labelFor(item as string)
          .toLowerCase()
          .includes(itemQuery.toLowerCase())
      }
    >
      <ComboboxPrimitive.Trigger
        ref={triggerRef}
        id={id}
        disabled={disabled}
        data-slot="multi-select-trigger"
        className={cn(
          'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors outline-none data-[popup-open]:border-ring data-[popup-open]:ring-3 data-[popup-open]:ring-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
          className
        )}
      >
        <div className="flex flex-1 flex-wrap items-center gap-1">
          {selected.length === 0 ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            selected.map((option) => (
              <span
                key={option.value}
                className={cn(
                  'flex items-center gap-1 rounded-sm border px-1.5 py-1 text-xs font-medium',
                  option.badgeClassName ?? 'bg-muted text-foreground'
                )}
              >
                {option.label}
              </span>
            ))
          )}
        </div>
        <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      </ComboboxPrimitive.Trigger>

      <ComboboxContent anchor={triggerRef} className={cn('origin-top p-1', contentClassName)}>
        <InputGroup className="border-transparent bg-transparent focus-within:ring-0! has-[[data-slot=input-group-control]:focus-visible]:border-transparent has-[[data-slot=input-group-control]:focus-visible]:ring-0! dark:bg-transparent">
          <InputGroupAddon align="inline-start">
            <SearchIcon className="size-4 text-muted-foreground" />
          </InputGroupAddon>
          <ComboboxPrimitive.Input
            render={<InputGroupInput placeholder={searchPlaceholder} className="outline-none" />}
          />
        </InputGroup>

        <ComboboxEmpty>{onCreateOption ? null : emptyMessage}</ComboboxEmpty>

        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {iconFor(item) ? (
                <span className="flex shrink-0 items-center [&_svg]:size-4">{iconFor(item)}</span>
              ) : null}
              {labelFor(item)}
            </ComboboxItem>
          )}
        </ComboboxList>

        {onCreateOption ? (
          <div className="border-t border-border p-1">
            <button
              type="button"
              data-slot="multi-select-create"
              className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-sm text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-accent-foreground"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => onCreateOption(query.trim())}
            >
              <PlusIcon className="size-4" />
              {createOptionLabel
                ? createOptionLabel(query.trim())
                : query.trim()
                  ? `Create "${query.trim()}"`
                  : 'Create tag'}
            </button>
          </div>
        ) : null}
      </ComboboxContent>
    </ComboboxRoot>
  );
}

export { MultiSelect };
