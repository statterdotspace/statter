import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { MonitorOrm } from '@statter/database';
import { toDto, toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentMonitor } from '../monitor/decorators/current-monitor.decorator';
import { MonitorExistsGuard } from '../monitor/guards/monitor-exists.guard';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { CheckHistoryQueryDto } from './dto/request/check-history-query.dto';
import { ListChecksQueryDto } from './dto/request/list-checks-query.dto';
import { MonitorStatsQueryDto } from './dto/request/monitor-stats-query.dto';
import { CheckResponseDto } from './dto/response/check-response.dto';
import {
  RequestWaterfallResponse,
  WaterfallPhase,
} from './dto/response/request-waterfall-response.dto';
import { MonitorStatsResponse } from './dto/response/monitor-stats-response.dto';
import { StatsPeriod } from './dto/request/monitor-stats-query.dto';
import { CheckService } from './check.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { ApiPaginatedResponse } from '../core/swagger/api-paginated-response.decorator';

const PERIOD_HOURS: Record<StatsPeriod, number> = { '24h': 24, '7d': 168, '30d': 720 };

/** Rendered left to right, in the order a request actually spends its time. */
const PHASE_ORDER = ['dns', 'tcp', 'tls', 'ttfb', 'transfer'] as const;

/** Resolve an explicit range, or fall back to the legacy fixed period. */
const getStatsRange = (query: {
  from?: string;
  to?: string;
  period?: StatsPeriod;
}): { from: Date; to: Date } => {
  if (query.from && query.to) {
    return { from: new Date(query.from), to: new Date(query.to) };
  }
  const to = new Date();
  const from = new Date(to.getTime() - PERIOD_HOURS[query.period ?? '24h'] * 60 * 60 * 1000);
  return { from, to };
};

@ApiTags(SWAGGER_TAGS.CHECKS)
@ApiWorkspaceScoped()
@ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id the checks belong to.' })
@Controller('monitors/:monitorId/checks')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, MonitorExistsGuard)
@Auth()
export class CheckController {
  constructor(private readonly checkService: CheckService) {}

  @Get()
  @ApiOperation({ summary: 'List checks', description: 'Paginated check results for the monitor, newest first.' })
  @ApiPaginatedResponse(CheckResponseDto)
  async list(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Query() query: ListChecksQueryDto
  ) {
    const page = query.page ?? 1;
    const limit = query.perPage ?? query.limit ?? 20;

    const checks = await this.checkService.findManyByMonitorId(monitor.id, page, limit);

    return toPaginatedDto(CheckResponseDto, checks);
  }

  @Get('latest')
  @ApiOperation({ summary: 'Latest check', description: 'The most recent check result for the monitor.' })
  @ApiOkResponse({ type: CheckResponseDto })
  async latest(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const check = await this.checkService.findLatestByMonitorId(monitor.id);
    return toDto(CheckResponseDto, check);
  }

  @Get('history')
  @ApiOperation({ summary: 'Check history', description: 'Recent checks over the last N days (default 30), capped by `limit`.' })
  @ApiOkResponse({ type: CheckResponseDto, isArray: true })
  async history(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Query() query: CheckHistoryQueryDto
  ) {
    const days = query.days ?? 30;
    const limit = query.limit ?? 1000;
    const checks = await this.checkService.findRecentByMonitorId(monitor.id, days, limit);

    return checks.map((check) => toDto(CheckResponseDto, check));
  }

  @Get('stats')
  @ApiOperation({ summary: 'Monitor stats', description: 'Uptime, latency percentiles and daily uptime bars over an explicit range or fixed period.' })
  @ApiOkResponse({ type: MonitorStatsResponse })
  async stats(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Query() query: MonitorStatsQueryDto
  ) {
    const { from, to } = getStatsRange(query);
    return this.checkService.getStats(monitor.id, from, to);
  }

  /**
   * Phase breakdown of the request — DNS, TCP, TLS, first byte and transfer,
   * each with its own percentiles and its share of the total.
   */
  @Get('waterfall')
  @ApiOperation({
    summary: 'Request waterfall',
    description: 'Phase breakdown of the request — DNS, TCP, TLS, first byte and transfer — each with percentiles and its share of the total.',
  })
  @ApiOkResponse({ type: RequestWaterfallResponse })
  async waterfall(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Query() query: MonitorStatsQueryDto
  ): Promise<RequestWaterfallResponse> {
    const { from, to } = getStatsRange(query);
    const rows = await this.checkService.getPhaseStats(monitor.id, from, to);

    const sampledChecks = rows.reduce((max, row) => Math.max(max, Number(row.samples)), 0);
    const avgTotalMs = rows.length > 0 && rows[0].avg_total_ms !== null
      ? Number(rows[0].avg_total_ms)
      : null;

    // Shares are computed against the summed phases rather than the recorded
    // total: the two differ slightly (queueing, redirect hops), and a bar chart
    // that adds up to 100% is the more useful answer.
    const summedAvg = rows.reduce((total, row) => total + Number(row.avg_ms ?? 0), 0);

    const phases: WaterfallPhase[] = PHASE_ORDER.map((phase) => {
      const row = rows.find((candidate) => candidate.phase === phase);
      const avgMs = row?.avg_ms != null ? Number(row.avg_ms) : null;

      return {
        phase,
        avgMs,
        p50Ms: row?.p50_ms != null ? Number(row.p50_ms) : null,
        p95Ms: row?.p95_ms != null ? Number(row.p95_ms) : null,
        p99Ms: row?.p99_ms != null ? Number(row.p99_ms) : null,
        sharePct:
          summedAvg > 0 && avgMs !== null ? Math.round((avgMs / summedAvg) * 1000) / 10 : 0,
      };
    });

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      sampledChecks,
      avgTotalMs,
      phases,
    };
  }
}
