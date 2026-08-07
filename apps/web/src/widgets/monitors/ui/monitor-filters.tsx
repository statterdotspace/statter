'use client';

import { ArrowDownAZ, ArrowUpAZ, Search } from 'lucide-react';
import { monitorRegionOptions, monitorStatusOptions, monitorTypeOptions } from '@/entities/monitor';
import type {
  MonitorListQuery,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@/entities/monitor';
import type { Project } from '@/entities/project';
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

const sortByOptions: { value: NonNullable<MonitorListQuery['sortBy']>; label: string }[] = [
  { value: 'createdAt', label: 'Date created' },
  { value: 'updatedAt', label: 'Date updated' },
  { value: 'lastCheckAt', label: 'Last check' },
  { value: 'name', label: 'Name' },
];

interface MonitorFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  projects: Project[];
  projectId?: string;
  onProjectChange: (value?: string) => void;
  status?: MonitorStatus;
  onStatusChange: (value?: MonitorStatus) => void;
  type?: MonitorType;
  onTypeChange: (value?: MonitorType) => void;
  region?: MonitorRegion;
  onRegionChange: (value?: MonitorRegion) => void;
  sortBy: NonNullable<MonitorListQuery['sortBy']>;
  onSortByChange: (value: NonNullable<MonitorListQuery['sortBy']>) => void;
  sortOrder: NonNullable<MonitorListQuery['sortOrder']>;
  onSortOrderChange: (value: NonNullable<MonitorListQuery['sortOrder']>) => void;
}

const MonitorFilters = ({
  search,
  onSearchChange,
  projects,
  projectId,
  onProjectChange,
  status,
  onStatusChange,
  type,
  onTypeChange,
  region,
  onRegionChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
}: MonitorFiltersProps) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search monitors..."
          className="pl-8"
        />
      </div>

      <Select
        items={{
          [ALL_VALUE]: 'All projects',
          ...Object.fromEntries(projects.map((project) => [project.id, project.name])),
        }}
        value={projectId ?? ALL_VALUE}
        onValueChange={(value) =>
          onProjectChange(value === ALL_VALUE ? undefined : (value ?? undefined))
        }
      >
        <SelectTrigger size="sm">
          <SelectValue placeholder="Project" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>All projects</SelectItem>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        items={{
          [ALL_VALUE]: 'All statuses',
          ...Object.fromEntries(monitorStatusOptions.map((option) => [option, option])),
        }}
        value={status ?? ALL_VALUE}
        onValueChange={(value) =>
          onStatusChange(value === ALL_VALUE ? undefined : (value as MonitorStatus))
        }
      >
        <SelectTrigger size="sm">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>All statuses</SelectItem>
            {monitorStatusOptions.map((option) => (
              <SelectItem key={option} value={option} className="capitalize">
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        items={{
          [ALL_VALUE]: 'All types',
          ...Object.fromEntries(monitorTypeOptions.map((option) => [option, option.toUpperCase()])),
        }}
        value={type ?? ALL_VALUE}
        onValueChange={(value) =>
          onTypeChange(value === ALL_VALUE ? undefined : (value as MonitorType))
        }
      >
        <SelectTrigger size="sm">
          <SelectValue placeholder="Type" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>All types</SelectItem>
            {monitorTypeOptions.map((option) => (
              <SelectItem key={option} value={option} className="uppercase">
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        items={{
          [ALL_VALUE]: 'All regions',
          ...Object.fromEntries(monitorRegionOptions.map((option) => [option, option.toUpperCase()])),
        }}
        value={region ?? ALL_VALUE}
        onValueChange={(value) =>
          onRegionChange(value === ALL_VALUE ? undefined : (value as MonitorRegion))
        }
      >
        <SelectTrigger size="sm">
          <SelectValue placeholder="Region" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>All regions</SelectItem>
            {monitorRegionOptions.map((option) => (
              <SelectItem key={option} value={option} className="uppercase">
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="ml-auto flex items-center gap-1.5">
        <Select
          items={Object.fromEntries(sortByOptions.map((option) => [option.value, option.label]))}
          value={sortBy}
          onValueChange={(value) =>
            value && onSortByChange(value as NonNullable<MonitorListQuery['sortBy']>)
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

export { MonitorFilters };
