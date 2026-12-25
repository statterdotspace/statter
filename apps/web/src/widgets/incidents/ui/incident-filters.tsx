'use client';

import { Activity, LayoutGrid, Rows3, TriangleAlert, UserCheck } from 'lucide-react';
import { SearchFilters, createSortFilter, type SortOption } from '@/shared/ui/search-filters';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  incidentStatusOptions,
  type IncidentSeverity,
  type IncidentStatus,
  type AcknowledgedFilter,
} from '@/entities/incident';
import { INCIDENT_DISPLAY_PROPERTIES, type ListViewMode } from '@/entities/workspace-preferences';

const sortOptions = [
  { sortBy: 'startedAt', sortOrder: 'DESC', label: 'Newest' },
  { sortBy: 'startedAt', sortOrder: 'ASC', label: 'Oldest' },
] as const satisfies readonly SortOption<'startedAt'>[];

interface IncidentFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  status?: IncidentStatus;
  onStatusChange: (value?: IncidentStatus) => void;
  severity?: IncidentSeverity;
  onSeverityChange: (value?: IncidentSeverity) => void;
  acknowledged: AcknowledgedFilter;
  onAcknowledgedChange: (value: AcknowledgedFilter) => void;
  sortOrder: 'ASC' | 'DESC';
  onSortOrderChange: (value: 'ASC' | 'DESC') => void;
  viewMode: ListViewMode;
  onViewModeChange: (value: ListViewMode) => void;
  displayProperties: string[];
  onDisplayPropertiesChange: (value: string[]) => void;
}

const IncidentFilters = ({
  search,
  onSearchChange,
  status,
  onStatusChange,
  severity,
  onSeverityChange,
  acknowledged,
  onAcknowledgedChange,
  sortOrder,
  onSortOrderChange,
  viewMode,
  onViewModeChange,
  displayProperties,
  onDisplayPropertiesChange,
}: IncidentFiltersProps) => {
  return (
    <SearchFilters
      search={{
        value: search,
        onChange: onSearchChange,
        label: 'Search by monitor',
        placeholder: 'Search by monitor...',
      }}
      fields={[
        {
          id: 'status',
          label: 'Status',
          icon: <Activity />,
          value: status ?? 'all',
          items: {
            all: 'All statuses',
            ...Object.fromEntries(
              incidentStatusOptions.map((option) => [
                option,
                option.charAt(0).toUpperCase() + option.slice(1),
              ])
            ),
          },
          onChange: (value) =>
            onStatusChange(value === 'all' ? undefined : (value as IncidentStatus)),
        },
        {
          id: 'severity',
          label: 'Severity',
          icon: <TriangleAlert />,
          value: severity ?? 'all',
          items: {
            all: 'All severities',
            ...Object.fromEntries(
              incidentSeverityOptions.map((option) => [option, incidentSeverityLabel[option]])
            ),
          },
          onChange: (value) =>
            onSeverityChange(value === 'all' ? undefined : (value as IncidentSeverity)),
        },
        {
          id: 'ownership',
          label: 'Ownership',
          icon: <UserCheck />,
          value: acknowledged,
          emptyValue: 'all',
          items: {
            all: 'Any ownership',
            unacknowledged: 'Unacknowledged',
            acknowledged: 'Acknowledged',
          },
          onChange: (value) => onAcknowledgedChange(value as AcknowledgedFilter),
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
          sortBy: 'startedAt',
          sortOrder,
          options: sortOptions,
          onChange: (sort) => onSortOrderChange(sort.sortOrder),
        }),
      ]}
      displayProperties={{
        options: INCIDENT_DISPLAY_PROPERTIES,
        value: displayProperties,
        onChange: onDisplayPropertiesChange,
      }}
    />
  );
};

export { IncidentFilters };
