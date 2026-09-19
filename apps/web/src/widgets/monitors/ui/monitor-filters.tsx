'use client';

import {
  SearchFilters,
  createSortFilter,
  createdAtSortOptions,
  updatedAtSortOptions,
  nameSortOptions,
  type SortOption,
} from '@/shared/ui/search-filters';
import {
  monitorRegionOptions,
  monitorStatusOptions,
  monitorTypeOptions,
  type MonitorListQuery,
  type MonitorRegion,
  type MonitorStatus,
  type MonitorType,
} from '@/entities/monitor';
import type { Project } from '@/entities/project';

const sortOptions = [
  ...createdAtSortOptions,
  ...updatedAtSortOptions,
  ...nameSortOptions,
  { sortBy: 'lastCheckAt', sortOrder: 'DESC', label: 'Most recently checked' },
  { sortBy: 'lastCheckAt', sortOrder: 'ASC', label: 'Least recently checked' },
] as const satisfies readonly SortOption<NonNullable<MonitorListQuery['sortBy']>>[];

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
    <SearchFilters
      search={{
        value: search,
        onChange: onSearchChange,
        label: 'Search monitors',
        placeholder: 'Search monitors...',
      }}
      fields={[
        {
          id: 'project',
          label: 'Project',
          value: projectId ?? 'all',
          items: {
            all: 'All projects',
            ...Object.fromEntries(projects.map((project) => [project.id, project.name])),
          },
          onChange: (value) => onProjectChange(value === 'all' ? undefined : value),
        },
        {
          id: 'status',
          label: 'Status',
          value: status ?? 'all',
          items: {
            all: 'All statuses',
            ...Object.fromEntries(
              monitorStatusOptions.map((option) => [
                option,
                option.charAt(0).toUpperCase() + option.slice(1),
              ])
            ),
          },
          onChange: (value) =>
            onStatusChange(value === 'all' ? undefined : (value as MonitorStatus)),
        },
        {
          id: 'type',
          label: 'Type',
          value: type ?? 'all',
          items: {
            all: 'All types',
            ...Object.fromEntries(
              monitorTypeOptions.map((option) => [option, option.toUpperCase()])
            ),
          },
          onChange: (value) => onTypeChange(value === 'all' ? undefined : (value as MonitorType)),
        },
        {
          id: 'region',
          label: 'Region',
          value: region ?? 'all',
          items: {
            all: 'All regions',
            ...Object.fromEntries(
              monitorRegionOptions.map((option) => [option, option.toUpperCase()])
            ),
          },
          onChange: (value) =>
            onRegionChange(value === 'all' ? undefined : (value as MonitorRegion)),
        },
        createSortFilter({
          sortBy,
          sortOrder,
          options: sortOptions,
          onChange: (sort) => {
            onSortByChange(sort.sortBy);
            onSortOrderChange(sort.sortOrder);
          },
        }),
      ]}
    />
  );
};

export { MonitorFilters };
