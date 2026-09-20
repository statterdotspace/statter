import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { IncidentOrm, MonitorOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentMonitor } from '../monitor/decorators/current-monitor.decorator';
import { MonitorExistsGuard } from '../monitor/guards/monitor-exists.guard';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { CurrentIncident } from './decorators/current-incident.decorator';
import { IncidentExistsGuard } from './guards/incident-exists.guard';
import { IncidentResponseDto } from './dto/response/incident-response.dto';
import {
  MonitorDailyUptimeDto,
  MonitorPeriodStatDto,
  MonitorUptimeSummaryDto,
} from './dto/response/monitor-uptime-summary.dto';
import { IncidentService } from './incident.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';

@ApiTags(SWAGGER_TAGS.INCIDENTS)
@ApiWorkspaceScoped()
@ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, MonitorExistsGuard)
@Auth()
@Controller('monitors/:monitorId/incidents')
export class MonitorIncidentController {
  constructor(private readonly incidentService: IncidentService) {}

  // NOTE: declared before ':incidentId' so "report" isn't parsed as a UUID param.
  @Get('report')
  @ApiOperation({ summary: 'Monitor uptime report', description: 'Current status plus per-period and daily uptime summaries for the monitor.' })
  @ApiOkResponse({ type: MonitorUptimeSummaryDto })
  async report(@CurrentMonitor() monitor: MonitorOrm): Promise<MonitorUptimeSummaryDto> {
    const [periodRows, dailyRows, current] = await Promise.all([
      this.incidentService.getMonitorPeriodStats(monitor.id),
      this.incidentService.getMonitorDailyUptime(monitor.id),
      this.incidentService.getCurrentStatus(monitor),
    ]);

    const periods: MonitorPeriodStatDto[] = periodRows.map((row) => {
      const windowSeconds = Number(row.window_seconds);
      const downtimeSeconds = Math.min(Number(row.downtime_seconds), windowSeconds);
      const uptimePct =
        windowSeconds > 0
          ? Math.round(((windowSeconds - downtimeSeconds) / windowSeconds) * 10000) / 100
          : 100;

      return {
        period: row.label,
        uptimePct,
        downtimeSeconds,
        incidents: Number(row.incidents),
        longestSeconds: Number(row.longest_seconds),
        avgSeconds: Number(row.avg_seconds),
      };
    });

    const daily: MonitorDailyUptimeDto[] = dailyRows.map((row) => {
      const daySeconds = Number(row.day_seconds);
      const downtimeSeconds = Math.min(Number(row.downtime_seconds), daySeconds);
      const uptimePct =
        daySeconds > 0
          ? Math.round(((daySeconds - downtimeSeconds) / daySeconds) * 10000) / 100
          : 100;

      return {
        day: new Date(row.day).toISOString(),
        uptimePct,
        downtimeSeconds,
        daySeconds,
        hasData: daySeconds > 0,
      };
    });

    return {
      current: { status: current.status, since: current.since.toISOString() },
      periods,
      daily,
    };
  }

  @Get(':incidentId')
  @UseGuards(IncidentExistsGuard)
  @ApiParam({ name: 'incidentId', format: 'uuid', description: 'Incident id.' })
  @ApiOperation({ summary: 'Get a monitor incident by id' })
  @ApiOkResponse({ type: IncidentResponseDto })
  getById(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm
  ) {
    return toDto(IncidentResponseDto, incident);
  }
}
