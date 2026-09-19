'use client';

import { SearchFilters } from '@/shared/ui/search-filters';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  incidentStatusOptions,
  type IncidentSeverity,
  type IncidentStatus,
  type AcknowledgedFilter,
} from '@/entities/incident';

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
          value: acknowledged,
          items: {
            all: 'Any ownership',
            unacknowledged: 'Unacknowledged',
            acknowledged: 'Acknowledged',
          },
          onChange: (value) => onAcknowledgedChange(value as AcknowledgedFilter),
        },
        {
          id: 'sort',
          label: 'Sort by',
          value: sortOrder,
          items: { DESC: 'Newest', ASC: 'Oldest' },
          onChange: (value) => onSortOrderChange(value as 'ASC' | 'DESC'),
        },
      ]}
    />
  );
};

export { IncidentFilters };
