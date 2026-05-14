'use client';

import { ArrowDownAZ, ArrowUpAZ, Search } from 'lucide-react';
import { incidentStatusOptions, type IncidentStatus } from '@/entities/incident';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

const ALL_VALUE = 'all';

interface IncidentFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  status?: IncidentStatus;
  onStatusChange: (value?: IncidentStatus) => void;
  sortOrder: 'ASC' | 'DESC';
  onSortOrderChange: (value: 'ASC' | 'DESC') => void;
}

const IncidentFilters = ({
  search,
  onSearchChange,
  status,
  onStatusChange,
  sortOrder,
  onSortOrderChange,
}: IncidentFiltersProps) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by monitor..."
          className="pl-8"
        />
      </div>

      <Select
        items={{
          [ALL_VALUE]: 'All statuses',
          ...Object.fromEntries(incidentStatusOptions.map((option) => [option, option])),
        }}
        value={status ?? ALL_VALUE}
        onValueChange={(value) =>
          onStatusChange(value === ALL_VALUE ? undefined : (value as IncidentStatus))
        }
      >
        <SelectTrigger size="sm">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>All statuses</SelectItem>
            {incidentStatusOptions.map((option) => (
              <SelectItem key={option} value={option} className="capitalize">
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="ml-auto flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => onSortOrderChange(sortOrder === 'ASC' ? 'DESC' : 'ASC')}
          aria-label={sortOrder === 'ASC' ? 'Sort ascending' : 'Sort descending'}
        >
          {sortOrder === 'ASC' ? (
            <ArrowUpAZ className="size-4" />
          ) : (
            <ArrowDownAZ className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
};

export { IncidentFilters };
