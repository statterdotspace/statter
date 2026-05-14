'use client';

import { ArrowDownAZ, ArrowUpAZ, Search } from 'lucide-react';
import type { ProjectListQuery } from '@/entities/project';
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

const sortByOptions: { value: NonNullable<ProjectListQuery['sortBy']>; label: string }[] = [
  { value: 'createdAt', label: 'Date created' },
  { value: 'updatedAt', label: 'Date updated' },
  { value: 'name', label: 'Name' },
];

interface ProjectFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  sortBy: NonNullable<ProjectListQuery['sortBy']>;
  onSortByChange: (value: NonNullable<ProjectListQuery['sortBy']>) => void;
  sortOrder: NonNullable<ProjectListQuery['sortOrder']>;
  onSortOrderChange: (value: NonNullable<ProjectListQuery['sortOrder']>) => void;
}

const ProjectFilters = ({
  search,
  onSearchChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
}: ProjectFiltersProps) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search projects..."
          className="pl-8"
        />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <Select
          items={Object.fromEntries(sortByOptions.map((option) => [option.value, option.label]))}
          value={sortBy}
          onValueChange={(value) =>
            value && onSortByChange(value as NonNullable<ProjectListQuery['sortBy']>)
          }
        >
          <SelectTrigger size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {sortByOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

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

export { ProjectFilters };
