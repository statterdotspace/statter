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
  /** Optional leading element (e.g. a coloured icon) shown in chips and the list. */
  icon?: React.ReactNode;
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
  /**
   * When provided, a "create" action is rendered at the bottom of the popup.
   * It receives the current search query (may be empty).
   */
  onCreateOption?: (query: string) => void;
  /** Label for the create action. Receives the current search query. */
  createOptionLabel?: (query: string) => React.ReactNode;
}

/**
 * A searchable multi-select built on the Combobox primitive. Selected options
 * appear as removable chips in the trigger; the popup holds a search field and
 * a checkable list, with an optional "create" action at the bottom.
 */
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
  // The popup must anchor to the trigger. base-ui otherwise anchors to the
  // combobox input — which here lives inside the popup — drifting it off-screen.
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);

  const optionByValue = React.useMemo(
    () => new Map(options.map((option) => [option.value, option])),
    [options]
  );
  const labelFor = (v: string) => optionByValue.get(v)?.label ?? v;
  const iconFor = (v: string) => optionByValue.get(v)?.icon ?? null;
  // base-ui treats a plain array of items as the selection values, so items are
  // the value strings and labels are resolved for display and filtering.
  const itemValues = React.useMemo(() => options.map((option) => option.value), [options]);
  const selected = value.map((v) => ({ value: v, label: labelFor(v), icon: iconFor(v) }));

  const remove = (optionValue: string) => {
    onValueChange(value.filter((v) => v !== optionValue));
  };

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
          'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm shadow-xs transition-colors outline-none data-[popup-open]:border-ring data-[popup-open]:ring-3 data-[popup-open]:ring-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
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
                className="flex items-center gap-1 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground"
              >
                {option.icon ? (
                  <span className="flex shrink-0 items-center [&_svg]:size-3">{option.icon}</span>
                ) : null}
                {option.label}
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`Remove ${option.label}`}
                  className="-mr-0.5 flex size-3.5 items-center justify-center rounded-sm opacity-60 hover:opacity-100"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    event.preventDefault();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    remove(option.value);
                  }}
                >
                  <XIcon className="size-3" />
                </span>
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
