'use client';

import type { ReactNode } from 'react';
import { Activity, Globe } from 'lucide-react';
import { SearchFilters } from '@/shared/ui/search-filters';
import type { AnalyticsFilters } from '../model/use-analytics';
import { useAnalyticsFilterOptions } from '../model/use-analytics-filter-options';

interface AnalyticsFiltersBarProps {
  value: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
  /** Right side of the toolbar line — the range picker and export. */
  actions?: ReactNode;
}

const ALL = '__all__';

/** The one toolbar line of the page: Filter menu, active chips below, actions on the right. */
export const AnalyticsFiltersBar = ({ value, onChange, actions }: AnalyticsFiltersBarProps) => {
  const { monitors, domains, isLoading } = useAnalyticsFilterOptions();

  return (
    <SearchFilters
      actions={actions}
      fields={[
        {
          id: 'monitor',
          label: 'Monitor',
          icon: <Activity />,
          loading: isLoading,
          value: value.monitorId ?? ALL,
          emptyValue: ALL,
          items: {
            [ALL]: 'All monitors',
            ...Object.fromEntries(monitors.map((monitor) => [monitor.id, monitor.name])),
          },
          onChange: (monitorId) =>
            onChange({
              ...value,
              monitorId: !monitorId || monitorId === ALL ? undefined : monitorId,
            }),
        },
        {
          id: 'domain',
          label: 'Domain',
          icon: <Globe />,
          loading: isLoading,
          value: value.domain ?? ALL,
          emptyValue: ALL,
          items: {
            [ALL]: 'All domains',
            ...Object.fromEntries(domains.map((domain) => [domain, domain])),
          },
          onChange: (domain) =>
            onChange({ ...value, domain: !domain || domain === ALL ? undefined : domain }),
        },
      ]}
    />
  );
};
