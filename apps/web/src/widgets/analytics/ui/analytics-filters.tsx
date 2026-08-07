'use client';

import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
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

  const monitors = monitorsQuery.data?.data ?? [];
  const domains = Array.from(
    new Set(monitors.map((m) => m.domain).filter((d): d is string => Boolean(d)))
  ).sort();

  return (
    <div className="flex items-center gap-2">
      <Select
        items={{
          [ALL]: 'All monitors',
          ...Object.fromEntries(monitors.map((m) => [m.id, m.name])),
        }}
        value={value.monitorId ?? ALL}
        onValueChange={(v) =>
          onChange({ ...value, monitorId: v === ALL ? undefined : (v as string) })
        }
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All monitors" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>All monitors</SelectItem>
            {monitors.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        items={{
          [ALL]: 'All domains',
          ...Object.fromEntries(domains.map((d) => [d, d])),
        }}
        value={value.domain ?? ALL}
        onValueChange={(v) =>
          onChange({ ...value, domain: v === ALL ? undefined : (v as string) })
        }
      >
        <SelectTrigger className="w-[170px]">
          <SelectValue placeholder="All domains" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>All domains</SelectItem>
            {domains.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
};
