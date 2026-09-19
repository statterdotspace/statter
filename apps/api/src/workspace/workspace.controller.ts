import { Body, Controller, Delete, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { WorkspaceMemberRole, UserOrm, WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { slugify, toDto } from '@statter/utils';
import { PLAN_LIMITS } from '../billing/constants/limits.constants';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { StorageService } from '../core/modules/storage/storage.service';
import { createInvitationToken } from '../invitations/helpers/create-invitation-token';
import { UploadUrlResponseDto } from '../core/modules/storage/dto/response/upload-url-response.dto';
import { CurrentWorkspace } from './decorators/current-workspace.decorator';
import { CreateWorkspaceDto } from './dto/request/create-workspace.dto';
import { GenerateWorkspaceLogoUploadUrlDto } from './dto/request/generate-workspace-logo-upload-url.dto';
import { UpdateWorkspaceDto } from './dto/request/update-workspace.dto';
import { WorkspaceResponseDto } from './dto/response/workspace-response.dto';
import { WorkspaceExistsGuard } from './guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from './guards/workspace-header.guard';
import { WorkspaceLastRemainingGuard } from './guards/workspace-last-remaining.guard';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspaceWriteGuard } from './guards/workspace-write.guard';
import { WorkspaceService } from './workspace.service';

@Auth()
@Controller('workspaces')
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly storageService: StorageService
  ) {}

  @Post()
  async create(@CurrentUser() user: UserOrm, @Body() dto: CreateWorkspaceDto) {
    const workspace = await this.workspaceService.create({
      name: dto.name,
      slug: dto.slug ? slugify(dto.slug) : slugify(dto.name),
      logoUrl: dto.logoUrl ?? null,
      inviteCode: createInvitationToken(),
    });

    await this.workspaceService.createMembership({
      workspaceId: workspace.id,
      userId: user.id,
      role: WorkspaceMemberRole.OWNER,
    });

    // New workspaces are Free until a subscription says otherwise; seed the
    // ceilings row so limit checks always find one.
    const freeLimits = PLAN_LIMITS[WorkspacePlan.FREE];
    await this.workspaceService.upsertLimits(workspace.id, {
      maxMembers: freeLimits.maxMembers,
      maxProjects: freeLimits.maxProjects,
      maxMonitors: freeLimits.maxMonitors,
    });

    return toDto(WorkspaceResponseDto, workspace);
  }

  @Get()
  async list(@CurrentUser() user: UserOrm) {
    const workspaces = await this.workspaceService.findByUserId(user.id);
    return workspaces.map((workspace) => toDto(WorkspaceResponseDto, workspace));
  }

  @Get('current')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
  getCurrent(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return toDto(WorkspaceResponseDto, workspace);
  }

  @Patch('current')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, WorkspaceWriteGuard)
  async update(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: UpdateWorkspaceDto) {
    const updated = await this.workspaceService.update(workspace.id, {
      name: dto.name,
      logoUrl: dto.logoUrl,
      slug: dto.slug ? slugify(dto.slug) : undefined,
    });

    return toDto(WorkspaceResponseDto, updated);
  }

  @Delete('current')
  @UseGuards(
    WorkspaceHeaderGuard,
    WorkspaceExistsGuard,
    WorkspaceMemberGuard,
    WorkspaceWriteGuard,
    WorkspaceLastRemainingGuard
  )
  async remove(@CurrentWorkspace() workspace: WorkspaceOrm) {
    await this.workspaceService.delete(workspace.id);
    return { success: true };
  }

  @Post('current/logo/upload-url')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, WorkspaceWriteGuard)
  async generateWorkspaceLogoUploadUrl(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: GenerateWorkspaceLogoUploadUrlDto
  ) {
    const payload = await this.storageService.generatePresignedUploadUrl({
      ownerPath: `workspaces/${workspace.id}/logo`,
      fileName: dto.fileName,
      contentType: dto.contentType,
    });

    return toDto(UploadUrlResponseDto, payload);
  }

  @Post('current/invite-code/reset')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, WorkspaceWriteGuard)
  async resetInviteCode(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const updated = await this.workspaceService.update(workspace.id, {
      inviteCode: createInvitationToken(),
    });

    return toDto(WorkspaceResponseDto, updated);
  }
}
