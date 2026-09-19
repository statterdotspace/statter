import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageComponentService } from '../services/status-page-component.service';

/**
 * A reorder must not be able to file a component under another page's group.
 * Validates every `groupId` referenced by the component placements against the
 * groups that actually belong to this page.
 */
@Injectable()
export class ReorderGroupsBelongToPageGuard implements CanActivate {
  constructor(private readonly componentService: StatusPageComponentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const placements = request.body?.components;
    if (!Array.isArray(placements) || placements.length === 0) return true;

    const groupIds = [
      ...new Set(
        placements
          .map((placement: { groupId?: string | null }) => placement.groupId)
          .filter((groupId): groupId is string => typeof groupId === 'string')
      ),
    ];

    if (!groupIds.length) return true;

    const groups = await this.componentService.findGroupsByPageId(request.statusPage.id);
    const known = new Set(groups.map((group) => group.id));

    if (groupIds.some((groupId) => !known.has(groupId))) {
      throw new NotFoundException('Component group not found');
    }

    return true;
  }
}
