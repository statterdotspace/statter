'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { monitorApi } from '@/shared/api';
import { SearchFilters } from '@/shared/ui/search-filters';
import type { AnalyticsFilters } from '../model/use-analytics';

interface AnalyticsFiltersBarProps {
  value: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
}

const ALL = '__all__';

export const AnalyticsFiltersBar = ({ value, onChange }: AnalyticsFiltersBarProps) => {
  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'analytics-filter'],
    queryFn: () => monitorApi.list({ perPage: 100, page: 1 }),
    staleTime: 60_000,
  });

  const monitors = useMemo(() => monitorsQuery.data?.data ?? [], [monitorsQuery.data?.data]);
  const domains = useMemo(
    () =>
      Array.from(
        new Set(monitors.map((m) => m.domain).filter((d): d is string => Boolean(d)))
      ).sort(),
    [monitors]
  );

  return (
    <SearchFilters
      fields={[
        {
          id: 'monitor',
          label: 'Monitor',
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
