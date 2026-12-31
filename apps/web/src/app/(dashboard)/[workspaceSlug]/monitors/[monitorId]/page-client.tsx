'use client';

import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMonitorDetailsInsights } from '@/features/monitor';
import { monitorApi, sslApi } from '@/shared/api';
import { WORKSPACE_COOKIE_NAME } from '@/shared/config';
import { getCookieValue } from '@/shared/lib/utils';
import { useChecksRealtime, type ChecksRealtimeEvent, type Monitor } from '@/entities';
import {
  MonitorDetailsLoadingState,
  MonitorDetailsNotFoundState,
  MonitorDetailsPageHeader,
  MonitorDetailsSidebar,
  MonitorDetailsSummaryCard,
  MonitorHeartbeatCard,
  MonitorIncidentsCard,
  MonitorKpiGrid,
  MonitorLatencyChartCard,
  MonitorRegionsCard,
  MonitorUptimeReportCard,
  RequestWaterfallCard,
  UptimeBar,
} from '@/widgets/monitors';
import { SslCertificateCard } from '@/widgets/ssl';
import { DetailsLayout, DetailsSection } from '@/shared/ui/details-layout';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';

interface MonitorDetailsPageClientProps {
  workspaceSlug: string;
  monitorId: string;
}

const MonitorDetailsPageClient = ({ workspaceSlug, monitorId }: MonitorDetailsPageClientProps) => {
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState<string | undefined>();

  const monitorQuery = useQuery({
    queryKey: ['monitor', monitorId],
    queryFn: () => monitorApi.getById(monitorId),
    enabled: Boolean(workspaceId),
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    setWorkspaceId(getCookieValue(document.cookie, WORKSPACE_COOKIE_NAME));
  }, []);

  const handleCheckEvent = useCallback(
    (event: ChecksRealtimeEvent) => {
      if (event.monitorId !== monitorId) return;

      queryClient.setQueryData<Monitor>(['monitor', monitorId], (monitor) => {
        if (!monitor) return monitor;
        return {
          ...monitor,
          lastCheckAt: event.monitor.lastCheckAt,
          lastStatus: event.monitor.lastStatus ?? undefined,
          lastLatencyMs: event.monitor.lastLatencyMs ?? undefined,
          lastCheck: event.check,
        };
      });

      // Refresh derived metrics after a new check arrives.
      void queryClient.invalidateQueries({ queryKey: ['monitor-stats', monitorId] });
      void queryClient.invalidateQueries({ queryKey: ['monitor-uptime-summary', monitorId] });
      void queryClient.invalidateQueries({ queryKey: ['monitor-incidents', monitorId] });
      void queryClient.invalidateQueries({ queryKey: ['monitor-regions', monitorId] });
    },
    [monitorId, queryClient]
  );

  useChecksRealtime({ workspaceId, onEvent: handleCheckEvent });

  const isLoading = !workspaceId || monitorQuery.isLoading;
  const monitor = monitorQuery.data ?? null;

  const insights = useMonitorDetailsInsights({ monitorId });

  // Only TLS-bearing monitors ever have a snapshot; the card hides itself
  // when there is none, so a plain TCP check costs one cheap 404.
  const sslQuery = useQuery({
    queryKey: ['monitor-ssl', monitorId],
    queryFn: () => sslApi.getByMonitor(monitorId),
    enabled: Boolean(workspaceId),
  });

  if (isLoading) return <MonitorDetailsLoadingState />;
  if (!monitor) return <MonitorDetailsNotFoundState workspaceSlug={workspaceSlug} />;

  return (
    <PageContainer>
      <PageHeader>
        <MonitorDetailsPageHeader workspaceSlug={workspaceSlug} monitorName={monitor.name} />
      </PageHeader>

      <PageContent className="py-6">
        <DetailsLayout
          header={<MonitorDetailsSummaryCard monitor={monitor} />}
          aside={<MonitorDetailsSidebar monitor={monitor} />}
        >
          <div className="space-y-6">
            <MonitorKpiGrid
              isLoading={insights.isLoading}
              hasData={insights.hasUptimeData}
              uptime30dPct={insights.uptime30dPct}
              downtime30dSeconds={insights.downtime30dSeconds}
              minMs={insights.minMs}
              avgMs={insights.avgMs}
              maxMs={insights.maxMs}
              sslExpiresAt={monitor.sslExpiresAt ?? null}
              sloTargetPct={monitor.sloTargetPct}
            />

            <DetailsSection title="30-day uptime">
              <div className="space-y-1.5">
                <UptimeBar dailyUptime={insights.dailyUptime} />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>30 days ago</span>
                  <span>Today</span>
                </div>
              </div>
            </DetailsSection>

            {monitor.type === 'heartbeat' && <MonitorHeartbeatCard monitor={monitor} />}

            {/* A heartbeat is pushed, not checked from anywhere — no regions to show. */}
            {monitor.type !== 'heartbeat' && <MonitorRegionsCard monitor={monitor} />}

            <MonitorLatencyChartCard
              chartData={insights.chartData}
              chartRegions={insights.chartRegions}
              range={insights.range}
              timeRangeLabel={insights.timeRangeLabel}
              isHourlyRange={insights.isHourlyRange}
              onRangeChange={insights.setRange}
            />

            <RequestWaterfallCard
              monitorId={monitorId}
              range={{ from: insights.range.from, to: insights.range.to }}
            />

            {!!sslQuery.data && (
              <SslCertificateCard snapshot={sslQuery.data} isLoading={sslQuery.isLoading} />
            )}

            <MonitorUptimeReportCard
              rows={insights.periodStats}
              isLoading={insights.isSummaryLoading}
            />

            <MonitorIncidentsCard
              incidents={insights.incidents}
              isLoading={insights.isIncidentsLoading}
              workspaceSlug={workspaceSlug}
            />
          </div>
        </DetailsLayout>
      </PageContent>
    </PageContainer>
  );
};

export { MonitorDetailsPageClient };
