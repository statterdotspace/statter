import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MembersService } from '../../members/members.service';

/**
 * An incident can only be assigned to someone who is actually in the
 * workspace — otherwise it would sit with a name nobody can page.
 * `assigneeId: null` is the un-assign case and needs no check.
 */
@Injectable()
export class AssigneeIsMemberGuard implements CanActivate {
  constructor(private readonly membersService: MembersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const assigneeId = request.body?.['assigneeId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (assigneeId === null || assigneeId === undefined) return true;
    if (typeof assigneeId !== 'string' || !workspaceId) return true;

    const member = await this.membersService.findByUserId(workspaceId, assigneeId);
    if (!member) {
      throw new NotFoundException('Assignee is not a member of this workspace');
    }

    return true;
  }
}
