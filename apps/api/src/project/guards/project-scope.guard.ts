import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WorkspaceMemberRole } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { ProjectMemberService } from '../project-member.service';

@Injectable()
export class ProjectScopeGuard implements CanActivate {
  constructor(private readonly projectMemberService: ProjectMemberService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    const role = request.workspaceMember?.role;

    if (!workspaceId || !role) return true;

    if (role === WorkspaceMemberRole.OWNER || role === WorkspaceMemberRole.ADMIN) {
      request.accessibleMonitorIds = null;
      return true;
    }

    request.accessibleMonitorIds = await this.projectMemberService.resolveAccessibleMonitorIds(
      workspaceId,
      request.user.id
    );
    return true;
  }
}
