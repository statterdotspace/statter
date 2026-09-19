'use client';

import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@statter/ui/components/input';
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

interface SearchFiltersProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
    disabled?: boolean;
  };
  fields?: readonly FilterField[];
  /** Called after a search or filter change, for example to reset pagination. */
  onChange?: () => void;
  actions?: ReactNode;
  className?: string;
}

const SearchFilters = ({
  search,
  fields = [],
  onChange,
  actions,
  className,
}: SearchFiltersProps) => (
  <div className={cn('flex flex-wrap items-center gap-2', className)}>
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
          className="pl-8"
        />
      </div>
    ) : null}
    {fields.map((field) => (
      <Select
        key={field.id}
        items={field.items}
        value={field.value}
        disabled={field.disabled}
        onValueChange={(value) => {
          if (value === null) return;
          field.onChange(value);
          onChange?.();
        }}
      >
        <SelectTrigger aria-label={field.label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="w-full max-w-xs">
          <SelectGroup>
            {Object.entries(field.items).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    ))}
    {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
  </div>
);

export { SearchFilters };
export type { SearchFiltersProps };
