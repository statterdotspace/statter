import {  Controller, Get, Query, UseGuards } from '@nestjs/common';
import { WorkspaceOrm } from '@statter/database';
import { toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { IncidentService } from './incident.service';
import { ListIncidentsQueryDto } from './dto/request/list-incidents-query.dto';
import { IncidentResponseDto } from './dto/response/incident-response.dto';

@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
@Controller('incidents')
export class IncidentController {
  constructor(private readonly incidentService: IncidentService) {}

  @Get()
  async list(
    @CurrentWorkspace() workspace: WorkspaceOrm ,
    @Query() query: ListIncidentsQueryDto
  ) {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 10;

    const incidents = await this.incidentService.listByWorkspaceId(workspace.id, {
      page,
      perPage,
      monitorId: query.monitorId,
      projectId: query.projectId,
      status: query.status,
      severity: query.severity,
      acknowledged: query.acknowledged,
      assigneeId: query.assigneeId,
      search: query.search,
      sortOrder: query.sortOrder,
    });

    return toPaginatedDto(IncidentResponseDto, incidents);
  }
}
