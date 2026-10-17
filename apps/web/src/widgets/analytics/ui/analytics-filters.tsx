'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { monitorApi } from '@/shared/api';
import { SearchFilters } from '@/shared/ui/search-filters';
import type { AnalyticsFilters } from '../model/use-analytics';

interface AnalyticsFiltersBarProps {
  value: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
}

const ALL = '__all__';

export const AnalyticsFiltersBar = ({ value, onChange }: AnalyticsFiltersBarProps) => {
  const [search, setSearch] = useState('');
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
  const searchQuery = search.trim().toLowerCase();
  const filteredMonitors = useMemo(
    () =>
      monitors.filter(
        (monitor) =>
          monitor.id === value.monitorId ||
          !searchQuery ||
          monitor.name.toLowerCase().includes(searchQuery) ||
          monitor.domain?.toLowerCase().includes(searchQuery)
      ),
    [monitors, searchQuery, value.monitorId]
  );
  const filteredDomains = useMemo(
    () =>
      domains.filter(
        (domain) => domain === value.domain || !searchQuery || domain.includes(searchQuery)
      ),
    [domains, searchQuery, value.domain]
  );

  return (
    <SearchFilters
      search={{
        value: search,
        onChange: setSearch,
        label: 'Search monitors and domains',
        placeholder: 'Search monitors and domains...',
      }}
      fields={[
        {
          id: 'monitor',
          label: 'Monitor',
          value: value.monitorId ?? ALL,
          items: {
            [ALL]: 'All monitors',
            ...Object.fromEntries(filteredMonitors.map((monitor) => [monitor.id, monitor.name])),
          },
          onChange: (monitorId) =>
            onChange({ ...value, monitorId: monitorId === ALL ? undefined : monitorId }),
        },
        {
          id: 'domain',
          label: 'Domain',
          value: value.domain ?? ALL,
          items: {
            [ALL]: 'All domains',
            ...Object.fromEntries(filteredDomains.map((domain) => [domain, domain])),
          },
          onChange: (domain) =>
            onChange({ ...value, domain: domain === ALL ? undefined : domain }),
        },
      ]}
    />
  );
};
