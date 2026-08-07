import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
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
import { StatsPeriod } from './dto/request/monitor-stats-query.dto';
import { CheckService } from './check.service';

const PERIOD_HOURS: Record<StatsPeriod, number> = { '24h': 24, '7d': 168, '30d': 720 };

/** Resolve an explicit range, or fall back to the legacy fixed period. */
const resolveStatsRange = (query: {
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

@Controller('monitors/:monitorId/checks')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, MonitorExistsGuard)
@Auth()
export class CheckController {
  constructor(private readonly checkService: CheckService) {}

  @Get()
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
  async latest(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const check = await this.checkService.findLatestByMonitorId(monitor.id);
    return toDto(CheckResponseDto, check);
  }

  @Get('history')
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
  async stats(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Query() query: MonitorStatsQueryDto
  ) {
    const { from, to } = resolveStatsRange(query);
    return this.checkService.getStats(monitor.id, from, to);
  }
}
