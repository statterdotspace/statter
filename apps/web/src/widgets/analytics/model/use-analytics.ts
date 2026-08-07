'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { analyticsApi } from '@/shared/api';
import { bucketForSpanMs, makeDateRangeValue, type DateRangeValue } from '@/shared/lib/date-range';

export interface AnalyticsFilters {
  monitorId?: string;
  domain?: string;
}

export const useAnalytics = (projectId?: string) => {
  const [range, setRange] = useState<DateRangeValue>(() => makeDateRangeValue('last_30d'));
  const [filters, setFilters] = useState<AnalyticsFilters>({});

  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const isHourly = bucketForSpanMs(range.to.getTime() - range.from.getTime()) === 'hour';
  const scope = { from, to, projectId, monitorId: filters.monitorId, domain: filters.domain };
  const key = [from, to, projectId ?? null, filters.monitorId ?? null, filters.domain ?? null];

  const sloQuery = useQuery({
    queryKey: ['analytics', 'slo', ...key],
    queryFn: () => analyticsApi.slo({ ...scope, limit: 50 }),
  });

  const incidentsQuery = useQuery({
    queryKey: ['analytics', 'incidents', ...key],
    queryFn: () => analyticsApi.incidents(scope),
  });

  const timeseriesQuery = useQuery({
    queryKey: ['analytics', 'timeseries', ...key],
    queryFn: () => analyticsApi.timeseries(scope),
  });

  const breakdownQuery = useQuery({
    queryKey: ['analytics', 'breakdown', ...key],
    queryFn: () => analyticsApi.breakdown(scope),
  });

  return {
    range,
    setRange,
    filters,
    setFilters,
    isHourly,
    slo: sloQuery.data,
    sloLoading: sloQuery.isLoading,
    incidents: incidentsQuery.data,
    incidentsLoading: incidentsQuery.isLoading,
    timeseries: timeseriesQuery.data,
    timeseriesLoading: timeseriesQuery.isLoading,
    breakdown: breakdownQuery.data,
    breakdownLoading: breakdownQuery.isLoading,
    refetch: () => {
      void sloQuery.refetch();
      void incidentsQuery.refetch();
      void timeseriesQuery.refetch();
      void breakdownQuery.refetch();
    },
  };
};
