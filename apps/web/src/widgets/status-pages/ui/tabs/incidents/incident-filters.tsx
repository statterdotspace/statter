'use client';

import { Activity, Zap } from 'lucide-react';
import {
  INCIDENT_IMPACT_LABEL,
  INCIDENT_STATUS_LABEL,
  type StatusPageIncidentsListQuery,
} from '@/entities/status-page';
import {
  SearchFilters,
  createSortFilter,
  updatedAtSortOptions,
  type SortOption,
} from '@/shared/ui/search-filters';
import type { useIncidentFilters } from '../../../model/use-incident-filters';

const sortOptions = [
  { sortBy: 'startedAt', sortOrder: 'DESC', label: 'Newest' },
  { sortBy: 'startedAt', sortOrder: 'ASC', label: 'Oldest' },
  ...updatedAtSortOptions,
  { sortBy: 'title', sortOrder: 'ASC', label: 'Title A–Z' },
  { sortBy: 'title', sortOrder: 'DESC', label: 'Title Z–A' },
] as const satisfies readonly SortOption<NonNullable<StatusPageIncidentsListQuery['sortBy']>>[];

interface IncidentFiltersProps {
  filters: ReturnType<typeof useIncidentFilters>;
}

export const IncidentFilters = ({ filters }: IncidentFiltersProps) => (
  <SearchFilters
    search={{
      value: filters.search,
      onChange: filters.setSearch,
      label: 'Search incidents',
      placeholder: 'Search incidents...',
    }}
    onChange={() => filters.setPage(1)}
    fields={[
      {
        id: 'status',
        label: 'Status',
        icon: <Activity />,
        value: filters.status,
        onChange: filters.setStatus,
        items: { all: 'All statuses', open: 'Open', ...INCIDENT_STATUS_LABEL },
      },
      {
        id: 'impact',
        label: 'Impact',
        icon: <Zap />,
        value: filters.impact,
        onChange: filters.setImpact,
        items: { all: 'All impacts', ...INCIDENT_IMPACT_LABEL },
      },
    ]}
    display={[
      createSortFilter({
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        options: sortOptions,
        onChange: (sort) => {
          filters.setSortBy(sort.sortBy);
          filters.setSortOrder(sort.sortOrder);
        },
      }),
    ]}
  />
);
