import { Body, Controller, Delete, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkspaceMemberRole, UserOrm, WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { isSelfHosted, slugify, toDto } from '@statter/utils';
import type { Request } from 'express';
import { PLAN_LIMITS } from '../billing/constants/limits.constants';
import { getSelfHostedTier } from '../billing/helpers/get-effective-plan';
import { getSelfHostedLimits } from './helpers/workspace-entitlement';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../audit-log/constants/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../audit-log/events/audit-record.event';
import { buildAuditEvent } from '../audit-log/helpers/build-audit-event';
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
import { WorkspaceLimitGuard } from './guards/workspace-limit.guard';
import { WorkspaceLastRemainingGuard } from './guards/workspace-last-remaining.guard';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspaceWriteGuard } from './guards/workspace-write.guard';
import { WorkspaceService } from './workspace.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiAuth, ApiWorkspaceHeader } from '../core/swagger/swagger.decorators';

@ApiTags(SWAGGER_TAGS.WORKSPACES)
@ApiAuth()
@Auth()
@Controller('workspaces')
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly storageService: StorageService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Post()
  @UseGuards(WorkspaceLimitGuard)
  @ApiOperation({
    summary: 'Create a workspace',
    description:
      'Creates a workspace and makes the caller its owner. Cloud seeds Free-plan limits; self-hosted seeds the instance edition limits and caps the number of workspaces on the instance.',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto })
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

    // New cloud workspaces are Free until a subscription says otherwise; self-hosted
    // ones start on the instance's edition (community or enterprise).
    const seedLimits = isSelfHosted()
      ? getSelfHostedLimits(getSelfHostedTier())
      : PLAN_LIMITS[WorkspacePlan.FREE];
    await this.workspaceService.upsertLimits(workspace.id, {
      maxMembers: seedLimits.maxMembers,
      maxMonitors: seedLimits.maxMonitors,
    });

    return toDto(WorkspaceResponseDto, workspace);
  }

  @Get()
  @ApiOperation({
    summary: 'List my workspaces',
    description: 'Returns every workspace the caller belongs to.',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto, isArray: true })
  async list(@CurrentUser() user: UserOrm) {
    const workspaces = await this.workspaceService.findByUserId(user.id);
    return workspaces.map((workspace) => toDto(WorkspaceResponseDto, workspace));
  }

  @Get('current')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
  @ApiWorkspaceHeader()
  @ApiOperation({
    summary: 'Get the current workspace',
    description: 'Returns the workspace named by the `x-workspace-id` header.',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto })
  getCurrent(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return toDto(WorkspaceResponseDto, workspace);
  }

  @Patch('current')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, WorkspaceWriteGuard)
  @ApiWorkspaceHeader()
  @ApiOperation({
    summary: 'Update the current workspace',
    description: 'Updates name, slug and/or logo. Requires write access.',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto })
  async update(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: UpdateWorkspaceDto,
    @Req() request: Request
  ) {
    const updated = await this.workspaceService.update(workspace.id, {
      name: dto.name,
      logoUrl: dto.logoUrl,
      slug: dto.slug ? slugify(dto.slug) : undefined,
      alertingSettings: dto.alertingSettings
        ? { requiredRegionConfirmations: dto.alertingSettings.requiredRegionConfirmations }
        : undefined,
    });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.WORKSPACE_UPDATED,
        targetType: 'workspace',
        targetId: workspace.id,
        targetLabel: updated?.name ?? workspace.name,
        metadata: { before: { name: workspace.name, slug: workspace.slug }, after: dto },
      })
    );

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
  @ApiWorkspaceHeader()
  @ApiOperation({
    summary: 'Delete the current workspace',
    description: 'Deletes the workspace. Blocked when it is the user last remaining workspace.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(@CurrentWorkspace() workspace: WorkspaceOrm) {
    await this.workspaceService.delete(workspace.id);
    return { success: true };
  }

  @Post('current/logo/upload-url')
  @UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, WorkspaceWriteGuard)
  @ApiWorkspaceHeader()
  @ApiOperation({
    summary: 'Get a workspace logo upload URL',
    description: 'Returns a presigned S3 URL for uploading the workspace logo.',
  })
  @ApiOkResponse({ type: UploadUrlResponseDto })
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
  @ApiWorkspaceHeader()
  @ApiOperation({
    summary: 'Reset the invite code',
    description: 'Regenerates the workspace shared invite code.',
  })
  @ApiOkResponse({ type: WorkspaceResponseDto })
  async resetInviteCode(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const updated = await this.workspaceService.update(workspace.id, {
      inviteCode: createInvitationToken(),
    });

    return toDto(WorkspaceResponseDto, updated);
  }
}
