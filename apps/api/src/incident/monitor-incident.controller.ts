import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { MonitorOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentMonitor } from '../monitor/decorators/current-monitor.decorator';
import { MonitorExistsGuard } from '../monitor/guards/monitor-exists.guard';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { IncidentService } from './incident.service';
import { IncidentResponseDto } from './dto/response/incident-response.dto';

@Controller('monitors/:monitorId/incidents')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, MonitorExistsGuard)
@Auth()
export class MonitorIncidentController {
  constructor(private readonly incidentService: IncidentService) {}

  @Get(':incidentId')
  async getById(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @Param('incidentId', ParseUUIDPipe) incidentId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const incident = await this.incidentService.findByIdAndMonitorId(incidentId, monitor.id);

    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    return toDto(IncidentResponseDto, incident);
  }
}
