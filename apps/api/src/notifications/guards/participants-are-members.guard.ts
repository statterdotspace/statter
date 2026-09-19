import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { MembersService } from '../../members/members.service';

interface ParticipantInput {
  userId?: string;
}

/**
 * A rotation may only name people who are in the workspace. Someone who left
 * would otherwise keep taking shifts that page nobody.
 */
@Injectable()
export class ParticipantsAreMembersGuard implements CanActivate {
  constructor(private readonly membersService: MembersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    if (!workspaceId) return true;

    const participants = (request.body?.['participants'] ?? []) as ParticipantInput[];
    const overrides = (request.body?.['overrides'] ?? []) as ParticipantInput[];

    const userIds = [...participants, ...overrides]
      .map((entry) => entry.userId)
      .filter((userId): userId is string => typeof userId === 'string');

    for (const userId of new Set(userIds)) {
      const member = await this.membersService.findByUserId(workspaceId, userId);
      if (!member) {
        throw new NotFoundException(`User ${userId} is not a member of this workspace`);
      }
    }

    return true;
  }
}
