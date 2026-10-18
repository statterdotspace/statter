'use client';

import { type ReactNode, useEffect } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@statter/ui/components/input';
import { cn } from '@/shared/lib/utils';
import { FilterChips } from './filter-chips';
import { FiltersMenu } from './filters-menu';
import {
  DisplayMenu,
  type DisplayPropertiesConfig,
  type DisplayViewConfig,
} from './display-menu';
import { fieldEmptyValue, isFieldActive, type FilterField } from './types';

interface SearchFiltersProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
    disabled?: boolean;
  };
  /** Filterable attributes, offered in the Filter menu and shown as chips. */
  fields?: readonly FilterField[];
  /** Ordering controls, gathered under the Display panel. */
  display?: readonly FilterField[];
  /** View mode (cards/rows) segmented control in the Display panel. */
  view?: DisplayViewConfig;
  /** Toggleable columns/properties in the Display panel. */
  displayProperties?: DisplayPropertiesConfig;
  /** Called after a search or filter change, for example to reset pagination. */
  onChange?: () => void;
  actions?: ReactNode;
  className?: string;
}

const SearchFilters = ({
  search,
  fields = [],
  display = [],
  view,
  displayProperties,
  onChange,
  actions,
  className,
}: SearchFiltersProps) => {
  const hasFilters = fields.length > 0;
  const hasDisplay = Boolean(display.length > 0 || view || displayProperties);
  const hasControls = hasFilters || hasDisplay;
  const activeFields = fields.filter(isFieldActive);

  // Escape clears every active filter, matching the "ESC" hint on the chips
  // row — but only when nothing else owns the key: an open popover or a focused
  // input consumes its own Escape first.
  useEffect(() => {
    if (activeFields.length === 0) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const active = document.activeElement;
      if (active && active !== document.body) return;
      activeFields.forEach((field) => field.onChange(fieldEmptyValue(field)));
      onChange?.();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFields, onChange]);

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        {hasFilters ? <FiltersMenu fields={fields} onChange={onChange} /> : null}
        {hasDisplay ? (
          <DisplayMenu
            fields={display}
            view={view}
            displayProperties={displayProperties}
            onChange={onChange}
          />
        ) : null}

        {search || actions ? (
          <div className={cn('flex items-center gap-2', hasControls && 'ml-auto')}>
            {search ? (
              <div className="relative w-full sm:w-64">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                <Input
                  aria-label={search.label}
                  placeholder={search.placeholder}
                  value={search.value}
                  disabled={search.disabled}
                  onChange={(event) => {
                    search.onChange(event.target.value);
                    onChange?.();
                  }}
                  className="pl-8 h-9"
                />
              </div>
            ) : null}
            {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
          </div>
        ) : null}
      </div>

      <FilterChips fields={fields} onChange={onChange} />
    </div>
  );
};

export { SearchFilters };
export type { SearchFiltersProps };
