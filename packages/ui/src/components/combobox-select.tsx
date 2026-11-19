'use client';

import * as React from 'react';
import { Combobox as ComboboxPrimitive } from '@base-ui/react';
import { ChevronDownIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react';

import { cn } from '../lib/utils';
import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
} from './combobox';
import { InputGroup, InputGroupAddon, InputGroupInput } from './input-group';

export interface ComboboxOption {
  value: string;
  label: string;
  /** Optional leading element (e.g. a coloured icon), shown in the list and trigger. */
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Extra text matched while searching, when the label alone is not enough. */
  keywords?: string;
}

type ComboboxContentAlign = React.ComponentProps<typeof ComboboxContent>['align'];
type ComboboxContentSide = React.ComponentProps<typeof ComboboxContent>['side'];

interface ComboboxBaseProps {
  options: ComboboxOption[];
  placeholder?: React.ReactNode;
  searchPlaceholder?: string;
  emptyState?: React.ReactNode;
  /** Leading icon shown in the default trigger. */
  icon?: React.ReactNode;
  /** Show the chevron caret in the default trigger. Defaults to true. */
  caret?: boolean;
  disabled?: boolean;
  id?: string;
  /** Classes for the default trigger button. */
  className?: string;
  contentClassName?: string;
  /** Hide the search field (useful for short, fixed lists). */
  hideSearch?: boolean;
  /** Replace the default trigger entirely. */
  trigger?: React.ReactElement;
  side?: ComboboxContentSide;
  align?: ComboboxContentAlign;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSearchChange?: (query: string) => void;
  /** When set, a "create" action is rendered at the bottom of the list. */
  onCreate?: (query: string) => void;
  createLabel?: (query: string) => React.ReactNode;
}

interface ComboboxSingleProps extends ComboboxBaseProps {
  multiple?: false;
  value: string | null;
  onValueChange: (value: string) => void;
}

interface ComboboxMultipleProps extends ComboboxBaseProps {
  multiple: true;
  value: string[];
  onValueChange: (value: string[]) => void;
}

export type ComboboxProps = ComboboxSingleProps | ComboboxMultipleProps;

const TYPED_INPUT_REASONS = new Set(['input-change', 'input-clear', 'input-paste']);

// The Base UI Combobox root is generic over single/multiple selection. This
// wrapper picks the mode at runtime, so it drives the root through a relaxed
// signature while keeping its own public props fully typed.
const Root = ComboboxRoot as React.FC<Record<string, unknown> & { children?: React.ReactNode }>;

/**
 * A select-style field built on the Base UI Combobox primitives (no cmdk): a
 * trigger button shows the current selection, the popup holds a searchable
 * list. Supports single and multiple selection and an optional "create" action.
 * The form keeps raw string values; the search input only filters the options.
 */
function Combobox(props: ComboboxProps) {
  const {
    options,
    placeholder = 'Select...',
    searchPlaceholder = 'Search...',
    emptyState = 'No results.',
    icon,
    caret = true,
    disabled = false,
    id,
    className,
    contentClassName,
    hideSearch = false,
    trigger,
    side,
    align = 'start',
    open: openProp,
    onOpenChange,
    onSearchChange,
    onCreate,
    createLabel,
    multiple = false,
  } = props;

  const [openInternal, setOpenInternal] = React.useState(false);
  const open = openProp ?? openInternal;
  const setOpen = (next: boolean) => {
    setOpenInternal(next);
    onOpenChange?.(next);
  };

  const [query, setQuery] = React.useState('');
  // The popup must anchor to the trigger; base-ui would otherwise anchor to the
  // search input, which lives inside the popup, drifting it off-screen.
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);

  const optionByValue = React.useMemo(
    () => new Map(options.map((option) => [option.value, option])),
    [options]
  );
  const itemValues = React.useMemo(() => options.map((option) => option.value), [options]);

  const searchText = (value: string) => {
    const option = optionByValue.get(value);
    return `${option?.label ?? value} ${option?.keywords ?? ''}`.toLowerCase();
  };

  const selectedValues = multiple
    ? ((props.value as string[]) ?? [])
    : props.value != null
      ? [props.value as string]
      : [];

  const commit = (next: string | string[] | null) => {
    if (multiple) {
      (props.onValueChange as (value: string[]) => void)((next ?? []) as string[]);
      return;
    }

    setOpen(false);
    // A single, required select never clears itself by re-picking the value.
    if (next != null) {
      (props.onValueChange as (value: string) => void)(next as string);
    }
  };

  React.useEffect(() => {
    setQuery('');
  }, [open]);

  const defaultTrigger = (
    <ComboboxPrimitive.Trigger
      ref={triggerRef}
      id={id}
      disabled={disabled}
      data-slot="combobox-select-trigger"
      className={cn(
        'group/combobox-trigger flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm shadow-xs transition-colors outline-none data-[popup-open]:border-ring data-[popup-open]:ring-3 data-[popup-open]:ring-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
        className
      )}
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {icon ? (
          <span className="flex shrink-0 items-center text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        ) : null}

        {selectedValues.length === 0 ? (
          <span className="text-muted-foreground">{placeholder}</span>
        ) : multiple ? (
          selectedValues.map((value) => {
            const option = optionByValue.get(value);
            return (
              <span
                key={value}
                className="flex items-center gap-1 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground"
              >
                {option?.icon ? (
                  <span className="flex shrink-0 items-center [&_svg]:size-3">{option.icon}</span>
                ) : null}
                {option?.label ?? value}
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`Remove ${option?.label ?? value}`}
                  className="-mr-0.5 flex size-3.5 items-center justify-center rounded-sm opacity-60 hover:opacity-100"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    event.preventDefault();
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    commit(selectedValues.filter((current) => current !== value));
                  }}
                >
                  <XIcon className="size-3" />
                </span>
              </span>
            );
          })
        ) : (
          <span className="truncate">
            {optionByValue.get(selectedValues[0]!)?.label ?? selectedValues[0]}
          </span>
        )}
      </span>

      {caret ? (
        <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground transition-transform group-data-[popup-open]/combobox-trigger:rotate-180" />
      ) : null}
    </ComboboxPrimitive.Trigger>
  );

  return (
    <Root
      items={itemValues}
      multiple={multiple}
      value={multiple ? selectedValues : ((props.value as string | null) ?? null)}
      onValueChange={(next: unknown) => commit(next as string | string[] | null)}
      open={open}
      onOpenChange={(next: boolean) => setOpen(next)}
      inputValue={query}
      onInputValueChange={(next: string, details?: { reason?: string }) => {
        if (!TYPED_INPUT_REASONS.has(details?.reason ?? '')) return;
        setQuery(next);
        onSearchChange?.(next);
      }}
      disabled={disabled}
      filter={
        hideSearch
          ? null
          : (item: unknown, itemQuery: string) =>
              searchText(item as string).includes(itemQuery.toLowerCase())
      }
    >
      {trigger ? (
        <ComboboxPrimitive.Trigger ref={triggerRef} id={id} disabled={disabled} render={trigger} />
      ) : (
        defaultTrigger
      )}

      <ComboboxContent
        anchor={triggerRef}
        side={side}
        align={align}
        className={cn('origin-top p-1', contentClassName)}
      >
        {!hideSearch ? (
          <InputGroup className="border-transparent bg-transparent focus-within:ring-0! has-[[data-slot=input-group-control]:focus-visible]:border-transparent has-[[data-slot=input-group-control]:focus-visible]:ring-0! dark:bg-transparent">
            <InputGroupAddon align="inline-start">
              <SearchIcon className="size-4 text-muted-foreground" />
            </InputGroupAddon>
            <ComboboxPrimitive.Input
              render={<InputGroupInput placeholder={searchPlaceholder} className="outline-none" />}
            />
          </InputGroup>
        ) : null}

        <ComboboxEmpty>{onCreate ? null : emptyState}</ComboboxEmpty>

        <ComboboxList>
          {(item: string) => {
            const option = optionByValue.get(item);
            return (
              <ComboboxItem key={item} value={item} disabled={option?.disabled}>
                {option?.icon ? (
                  <span className="flex shrink-0 items-center [&_svg]:size-4">{option.icon}</span>
                ) : null}
                {option?.label ?? item}
              </ComboboxItem>
            );
          }}
        </ComboboxList>

        {onCreate ? (
          <div className="border-t border-border p-1">
            <button
              type="button"
              data-slot="combobox-select-create"
              className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-sm text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-accent-foreground"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => onCreate(query.trim())}
            >
              <PlusIcon className="size-4" />
              {createLabel
                ? createLabel(query.trim())
                : query.trim()
                  ? `Create "${query.trim()}"`
                  : 'Create'}
            </button>
          </div>
        ) : null}
      </ComboboxContent>
    </Root>
  );
}

export { Combobox };
