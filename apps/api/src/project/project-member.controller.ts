import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProjectMemberOrm, ProjectOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { WorkspaceService } from '../workspace/workspace.service';
import { CurrentProject } from './decorators/current-project.decorator';
import { CurrentProjectMember } from './decorators/current-project-member.decorator';
import { CreateProjectMemberDto } from './dto/request/create-project-member.dto';
import { UpdateProjectMemberDto } from './dto/request/update-project-member.dto';
import { ProjectMemberResponseDto } from './dto/response/project-member-response.dto';
import { ProjectExistsGuard } from './guards/project-exists.guard';
import { ProjectMemberExistsGuard } from './guards/project-member-exists.guard';
import { ProjectMemberService } from './project-member.service';

@Controller('projects/:projectId/members')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, ProjectExistsGuard)
@Auth()
export class ProjectMemberController {
  constructor(
    private readonly projectMemberService: ProjectMemberService,
    private readonly workspaceService: WorkspaceService
  ) {}

  @Get()
  async list(@CurrentProject() project: ProjectOrm) {
    const members = await this.projectMemberService.findManyByProjectId(project.id);
    return members.map((member) => toDto(ProjectMemberResponseDto, this.toPlain(member)));
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard)
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentProject() project: ProjectOrm,
    @Body() dto: CreateProjectMemberDto
  ) {
    const workspaceMembership = await this.workspaceService.findMembership(
      workspace.id,
      dto.userId
    );
    if (!workspaceMembership) {
      throw new BadRequestException('User is not a member of this workspace');
    }

    const existing = await this.projectMemberService.findByProjectAndUser(project.id, dto.userId);
    if (existing) {
      throw new ConflictException('User is already a member of this project');
    }

    await this.assertMonitorsInProject(project.id, dto.monitorIds);

    const member = await this.projectMemberService.createMember({
      projectId: project.id,
      userId: dto.userId,
      role: dto.role,
      monitorIds: dto.monitorIds,
    });

    return toDto(ProjectMemberResponseDto, this.toPlain(member));
  }

  @Patch(':memberId')
  @UseGuards(WorkspaceWriteGuard, ProjectMemberExistsGuard)
  async update(
    @Param('memberId', ParseUUIDPipe) _memberId: string,
    @CurrentProject() project: ProjectOrm,
    @CurrentProjectMember() member: ProjectMemberOrm,
    @Body() dto: UpdateProjectMemberDto
  ) {
    await this.assertMonitorsInProject(project.id, dto.monitorIds);

    const updated = await this.projectMemberService.updateMember(member, {
      role: dto.role,
      monitorIds: dto.monitorIds,
    });

    return toDto(ProjectMemberResponseDto, this.toPlain(updated));
  }

  @Delete(':memberId')
  @UseGuards(WorkspaceWriteGuard, ProjectMemberExistsGuard)
  async remove(
    @Param('memberId', ParseUUIDPipe) _memberId: string,
    @CurrentProjectMember() member: ProjectMemberOrm
  ) {
    await this.projectMemberService.deleteMember(member.id);
    return { success: true };
  }

  /** Rejects any monitor id that does not belong to the project. */
  private async assertMonitorsInProject(projectId: string, monitorIds?: string[]): Promise<void> {
    if (!monitorIds || monitorIds.length === 0) return;

    const found = await this.projectMemberService.findMonitorIdsInProject(projectId, monitorIds);
    if (found.length !== new Set(monitorIds).size) {
      throw new BadRequestException('One or more monitors do not belong to this project');
    }
  }

  private toPlain(member: ProjectMemberOrm) {
    return {
      id: member.id,
      projectId: member.projectId,
      userId: member.userId,
      role: member.role,
      monitorIds: (member.monitorScopes ?? []).map((scope) => scope.monitorId),
      user: member.user,
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
    };
  }
}
