import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WorkspaceOrm } from '@statter/database';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { AnalyticsQueryDto, SloQueryDto } from './dto/request/analytics-query.dto';
import {
  IncidentKpiResponseDto,
  IncidentKpiTrendPoint,
  SloMonitorRow,
  SloSummaryResponseDto,
} from './dto/response/slo-summary-response.dto';
import {
  AnalyticsTimeseriesResponseDto,
  TimeseriesBucket,
} from './dto/response/analytics-timeseries-response.dto';
import {
  AnalyticsBreakdownResponseDto,
  BreakdownItem,
} from './dto/response/analytics-breakdown-response.dto';
import type { AnalyticsFilters, BreakdownRaw } from './analytics.service';
import { AnalyticsService } from './analytics.service';
import { ANALYTICS_PERIOD, AnalyticsPeriod } from './constants/analytics-period.constant';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const PERIOD_MS: Record<AnalyticsPeriod, number> = {
  [ANALYTICS_PERIOD.ONE_DAY]: DAY_IN_MS * 24,
  [ANALYTICS_PERIOD.SEVEN_DAYS]: DAY_IN_MS * 7,
  [ANALYTICS_PERIOD.THIRTY_DAYS]: DAY_IN_MS * 30,
  [ANALYTICS_PERIOD.NINETY_DAYS]: DAY_IN_MS * 90,
};

@ApiTags(SWAGGER_TAGS.ANALYTICS)
@ApiWorkspaceScoped()
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}


  private getRange(query: {
    from?: string;
    to?: string;
    period?: AnalyticsPeriod;
  }): { from: Date; to: Date } {
    if (query.from && query.to) {
      return { from: new Date(query.from), to: new Date(query.to) };
    }
    const period = query.period ?? ANALYTICS_PERIOD.THIRTY_DAYS;
    const to = new Date();
    const from = new Date(to.getTime() - PERIOD_MS[period]);
    return { from, to };
  }

  private filtersFrom(query: AnalyticsQueryDto): AnalyticsFilters {
    return { projectId: query.projectId, monitorId: query.monitorId, domain: query.domain };
  }

  @Get('slo')
  @ApiOperation({
    summary: 'SLO summary',
    description: 'Per-monitor uptime against SLO targets with error-budget burn for the selected period.',
  })
  @ApiOkResponse({ type: SloSummaryResponseDto })
  async slo(
    @CurrentWorkspace() workspace: WorkspaceOrm ,
    @Query() query: SloQueryDto
  ): Promise<SloSummaryResponseDto> {
    const period = query.period ?? ANALYTICS_PERIOD.THIRTY_DAYS;
    const { from, to } = this.getRange(query);
    const limit = query.limit ?? 50;

    const rawRows = await this.analyticsService.getSloRows(
      workspace.id,
      from,
      to,
      limit,
      this.filtersFrom(query)
    );

    const monitors: SloMonitorRow[] = rawRows.map((r) => {
      const target = Number(r.slo_target_pct);
      const totalSeconds = Number(r.total_seconds);
      const downSeconds = Number(r.down_seconds);
      const actualUptimePct =
        totalSeconds > 0 ? (1 - downSeconds / totalSeconds) * 100 : 100;

      // Error budget по вибраному періоду
      const errorBudgetSeconds = (1 - target / 100) * totalSeconds;
      const errorBudgetRemainingSeconds = Math.max(0, errorBudgetSeconds - downSeconds);
      const errorBudgetBurnPct =
        errorBudgetSeconds > 0
          ? Math.min(100, (downSeconds / errorBudgetSeconds) * 100)
          : downSeconds > 0
            ? 100
            : 0;
      const isBreaching = actualUptimePct < target;

      return {
        monitorId: r.monitor_id,
        monitorName: r.monitor_name,
        projectId: r.project_id,
        sloTargetPct: target,
        actualUptimePct: Number(actualUptimePct.toFixed(3)),
        totalSeconds: Math.round(totalSeconds),
        downSeconds: Math.round(downSeconds),
        errorBudgetSeconds: Math.round(errorBudgetSeconds),
        errorBudgetRemainingSeconds: Math.round(errorBudgetRemainingSeconds),
        errorBudgetBurnPct: Number(errorBudgetBurnPct.toFixed(2)),
        isBreaching,
      };
    });

    const averageUptimePct =
      monitors.length > 0
        ? Number(
            (
              monitors.reduce((acc, m) => acc + m.actualUptimePct, 0) / monitors.length
            ).toFixed(3)
          )
        : 100;
    const breachingCount = monitors.filter((m) => m.isBreaching).length;

    return {
      period,
      from: from.toISOString(),
      to: to.toISOString(),
      averageUptimePct,
      breachingCount,
      monitors,
    };
  }

  @Get('incidents')
  @ApiOperation({
    summary: 'Incident KPIs',
    description: 'Incident counts, MTTR/MTBF, trend buckets and period-over-period change.',
  })
  @ApiOkResponse({ type: IncidentKpiResponseDto })
  async incidents(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: AnalyticsQueryDto
  ): Promise<IncidentKpiResponseDto> {
    const period = query.period ?? ANALYTICS_PERIOD.THIRTY_DAYS;
    const { from, to } = this.getRange(query);
    const spanMs = to.getTime() - from.getTime();

    const bucketInterval: '1 hour' | '1 day' = spanMs <= 2 * DAY_IN_MS ? '1 hour' : '1 day';

    const [aggregate, trendRaw, prevPeriodCount] = await Promise.all([
      this.analyticsService.getIncidentAggregate(workspace.id, from, to, this.filtersFrom(query)),
      this.analyticsService.getIncidentTrend(workspace.id, from, to, bucketInterval, this.filtersFrom(query)),
      this.analyticsService.countIncidentsInRange(
        workspace.id,
        new Date(from.getTime() - spanMs),
        from,
        this.filtersFrom(query)
      ),
    ]);

    const totalIncidents = Number(aggregate?.total_incidents ?? 0);
    const openIncidents = Number(aggregate?.open_incidents ?? 0);
    const resolvedIncidents = Number(aggregate?.resolved_incidents ?? 0);
    const mttrSeconds = aggregate?.mttr_seconds == null ? null : Number(aggregate.mttr_seconds);
    const mtbfSeconds = aggregate?.mtbf_seconds == null ? null : Number(aggregate.mtbf_seconds);

    const trend: IncidentKpiTrendPoint[] = trendRaw.map((row) => ({
      bucket: new Date(row.bucket).toISOString(),
      incidentCount: Number(row.incident_count),
    }));

    const incidentCountChangePct =
      prevPeriodCount > 0
        ? Number((((totalIncidents - prevPeriodCount) / prevPeriodCount) * 100).toFixed(1))
        : totalIncidents > 0
          ? 100
          : 0;

    return {
      period,
      from: from.toISOString(),
      to: to.toISOString(),
      totalIncidents,
      openIncidents,
      resolvedIncidents,
      mttrSeconds: mttrSeconds != null ? Math.round(mttrSeconds) : null,
      mtbfSeconds: mtbfSeconds != null ? Math.round(mtbfSeconds) : null,
      trend,
      previousPeriodIncidents: prevPeriodCount,
      incidentCountChangePct,
    };
  }

  @Get('timeseries')
  @ApiOperation({
    summary: 'Latency & availability timeseries',
    description: 'Bucketed latency percentiles and up/down check counts over the period.',
  })
  @ApiOkResponse({ type: AnalyticsTimeseriesResponseDto })
  async timeseries(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: AnalyticsQueryDto
  ): Promise<AnalyticsTimeseriesResponseDto> {
    const period = query.period ?? ANALYTICS_PERIOD.THIRTY_DAYS;
    const { from, to } = this.getRange(query);
    const spanMs = to.getTime() - from.getTime();

    const bucketTrunc: 'hour' | 'day' = spanMs <= 2 * DAY_IN_MS ? 'hour' : 'day';

    const rows = await this.analyticsService.getTimeseries(
      workspace.id,
      from,
      to,
      bucketTrunc,
      this.filtersFrom(query)
    );

    const chart: TimeseriesBucket[] = rows.map((r) => ({
      bucket: new Date(r.bucket).toISOString(),
      region: r.region,
      avgMs: r.avg_ms != null ? Number(r.avg_ms) : null,
      p50Ms: r.p50_ms != null ? Number(r.p50_ms) : null,
      p75Ms: r.p75_ms != null ? Number(r.p75_ms) : null,
      p90Ms: r.p90_ms != null ? Number(r.p90_ms) : null,
      p95Ms: r.p95_ms != null ? Number(r.p95_ms) : null,
      p99Ms: r.p99_ms != null ? Number(r.p99_ms) : null,
      upChecks: Number(r.up_checks),
      downChecks: Number(r.down_checks),
      totalChecks: Number(r.total_checks),
    }));

    return { period, from: from.toISOString(), to: to.toISOString(), chart };
  }

  @Get('breakdown')
  @ApiOperation({
    summary: 'Analytics breakdowns',
    description: 'Grouped counts by region, status, status code, least reliable, slowest, failure reasons and latency distribution.',
  })
  @ApiOkResponse({ type: AnalyticsBreakdownResponseDto })
  async breakdown(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: AnalyticsQueryDto
  ): Promise<AnalyticsBreakdownResponseDto> {
    const period = query.period ?? ANALYTICS_PERIOD.THIRTY_DAYS;
    const { from, to } = this.getRange(query);

    const groups = await this.analyticsService.getBreakdowns(
      workspace.id,
      from,
      to,
      this.filtersFrom(query)
    );

    return {
      period,
      from: from.toISOString(),
      to: to.toISOString(),
      byRegion: this.mapBreakdown(groups.byRegion),
      byCheckStatus: this.mapBreakdown(groups.byCheckStatus),
      byStatusCode: this.mapBreakdown(groups.byStatusCode),
      leastReliable: this.mapBreakdown(groups.leastReliable),
      slowest: this.mapBreakdown(groups.slowest),
      failureReasons: this.mapBreakdown(groups.failureReasons),
      latencyDistribution: this.mapBreakdown(groups.latencyDistribution),
    };
  }

  private mapBreakdown(rows: BreakdownRaw[]): BreakdownItem[] {
    return rows.map((r) => ({
      key: r.key ?? 'n/a',
      label: r.label ?? 'n/a',
      count: Number(r.count),
      ...(r.down_count != null ? { downCount: Number(r.down_count) } : {}),
    }));
  }
}
