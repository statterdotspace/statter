'use client';

import { Activity, Globe, LayoutGrid, MapPin, Rows3, Tag as TagIcon } from 'lucide-react';
import {
  SearchFilters,
  createSortFilter,
  createdAtSortOptions,
  updatedAtSortOptions,
  nameSortOptions,
  type SortOption,
} from '@/shared/ui/search-filters';
import {
  monitorRegionLabelWithFlag,
  monitorRegionOptions,
  monitorStatusOptions,
  monitorTypeOptions,
  type MonitorListQuery,
  type MonitorRegion,
  type MonitorStatus,
  type MonitorType,
} from '@/entities/monitor';
import { MONITOR_DISPLAY_PROPERTIES, type ListViewMode } from '@/entities/workspace-preferences';
import type { Tag } from '@/entities/tag';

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
  tags: Tag[];
  tagsLoading?: boolean;
  tagId?: string;
  onTagChange: (value?: string) => void;
  status?: MonitorStatus;
  onStatusChange: (value?: MonitorStatus) => void;
  type?: MonitorType;
  onTypeChange: (value?: MonitorType) => void;
  region?: MonitorRegion;
  onRegionChange: (value?: MonitorRegion) => void;
  sortBy: NonNullable<MonitorListQuery['sortBy']>;
  sortOrder: NonNullable<MonitorListQuery['sortOrder']>;
  onSortChange: (
    sortBy: NonNullable<MonitorListQuery['sortBy']>,
    sortOrder: NonNullable<MonitorListQuery['sortOrder']>
  ) => void;
  viewMode: ListViewMode;
  onViewModeChange: (value: ListViewMode) => void;
  displayProperties: string[];
  onDisplayPropertiesChange: (value: string[]) => void;
}

const MonitorFilters = ({
  search,
  onSearchChange,
  tags,
  tagsLoading,
  tagId,
  onTagChange,
  status,
  onStatusChange,
  type,
  onTypeChange,
  region,
  onRegionChange,
  sortBy,
  sortOrder,
  onSortChange,
  viewMode,
  onViewModeChange,
  displayProperties,
  onDisplayPropertiesChange,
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
          id: 'tag',
          label: 'Tag',
          icon: <TagIcon />,
          loading: tagsLoading,
          value: tagId ?? 'all',
          items: {
            all: 'All tags',
            ...Object.fromEntries(tags.map((tag) => [tag.id, tag.name])),
          },
          onChange: (value) => onTagChange(value === 'all' ? undefined : value),
        },
        {
          id: 'status',
          label: 'Status',
          icon: <Activity />,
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
          icon: <Globe />,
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
          icon: <MapPin />,
          value: region ?? 'all',
          items: {
            all: 'All regions',
            ...Object.fromEntries(
              monitorRegionOptions.map((option) => [option, monitorRegionLabelWithFlag(option)])
            ),
          },
          onChange: (value) =>
            onRegionChange(value === 'all' ? undefined : (value as MonitorRegion)),
        },
      ]}
      view={{
        value: viewMode,
        onChange: (value) => onViewModeChange(value as ListViewMode),
        options: [
          { value: 'cards', label: 'Cards', icon: <LayoutGrid /> },
          { value: 'rows', label: 'Rows', icon: <Rows3 /> },
        ],
      }}
      display={[
        createSortFilter({
          sortBy,
          sortOrder,
          options: sortOptions,
          onChange: (sort) => onSortChange(sort.sortBy, sort.sortOrder),
        }),
      ]}
      displayProperties={{
        options: MONITOR_DISPLAY_PROPERTIES,
        value: displayProperties,
        onChange: onDisplayPropertiesChange,
      }}
    />
  );
};

export { MonitorFilters };
