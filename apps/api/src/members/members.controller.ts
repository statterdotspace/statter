import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserOrm, WorkspaceMemberRole, WorkspaceMemberOrm, WorkspaceOrm } from '@statter/database';
import { toPaginatedDto } from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../audit-log/constants/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../audit-log/events/audit-record.event';
import { buildAuditEvent } from '../audit-log/helpers/build-audit-event';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { ListWorkspaceMembersQueryDto } from './dto/request/list-workspace-members-query.dto';
import { WorkspaceMemberRowDto } from './dto/response/workspace-member-row.dto';
import { InvitationsService } from '../invitations/invitations.service';
import { CurrentMember } from './decorators/current-member.decorator';
import { Member } from './decorators/member.decorator';
import { UnifiedMemberRow } from './types';
import { RemovableMemberGuard } from './guards/can-remove-member.guard';
import { MembersService } from './members.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { ApiPaginatedResponse } from '../core/swagger/api-paginated-response.decorator';

@ApiTags(SWAGGER_TAGS.MEMBERS)
@ApiWorkspaceScoped()
@Controller('workspaces/current')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class WorkspaceMembersController {
  constructor(
    private readonly invitationsService: InvitationsService,
    private readonly membersService: MembersService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get('members')
  @ApiOperation({
    summary: 'List workspace members',
    description: 'Returns active members merged with pending invitations, paginated.',
  })
  @ApiPaginatedResponse(WorkspaceMemberRowDto)
  async listMembers(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Member('role') memberRole: WorkspaceMemberRole,
    @Query() query: ListWorkspaceMembersQueryDto
  ) {
    const now = new Date();

    await this.invitationsService.expirePending(workspace.id, now);

    const [members, pendingInvitations] = await Promise.all([
      this.membersService.findByWorkspaceId(workspace.id),
      this.invitationsService.listPendingByWorkspaceId(workspace.id, now),
    ]);

    const rows: UnifiedMemberRow[] = [
      ...members.map((member) => ({
        id: member.id,
        userId: member.userId,
        email: member.user.email,
        role: member.role,
        status: 'active' as const,
        createdAt: member.joinedAt,
      })),
      ...pendingInvitations.map((invitation) => ({
        id: invitation.id,
        userId: null,
        email: invitation.email,
        role: invitation.role,
        status: 'invited' as const,
        createdAt: invitation.createdAt,
      })),
    ];

    rows.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

    const page = query.page;
    const perPage = query.perPage;
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;
    const data = rows
      .slice(start, start + perPage)
      .map((row) => ({
        id: row.id,
        userId: row.userId,
        email: row.email,
        role: row.role,
        status: row.status,
      }));

    return toPaginatedDto(WorkspaceMemberRowDto, {
      data,
      meta: { page, perPage, total, totalPages, currentUserRole: memberRole },
    });
  }

  @Delete('members/:memberId')
  @UseGuards(WorkspaceWriteGuard, RemovableMemberGuard)
  @ApiParam({ name: 'memberId', format: 'uuid', description: 'Workspace member id.' })
  @ApiOperation({ summary: 'Remove a member', description: 'Removes a member from the workspace. Requires write access.' })
  @ApiOkResponse({ type: SuccessResponseDto })
  async removeMember(
    @Param('memberId', ParseUUIDPipe) _memberId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentMember() member: WorkspaceMemberOrm,
    @CurrentUser() user: UserOrm,
    @Req() request: Request
  ) {
    await this.membersService.delete(member.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.MEMBER_REMOVED,
        targetType: 'member',
        targetId: member.userId,
        targetLabel: member.user?.email ?? null,
      })
    );

    return { success: true };
  }
}
