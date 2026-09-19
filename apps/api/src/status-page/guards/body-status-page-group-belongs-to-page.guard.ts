import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageComponentService } from '../services/status-page-component.service';

/**
 * Validates `groupId` in the body so a component can never be filed under a
 * group from another status page. A null or absent `groupId` means "top level"
 * and needs no lookup.
 */
@Injectable()
export class BodyStatusPageGroupBelongsToPageGuard implements CanActivate {
  constructor(private readonly componentService: StatusPageComponentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const groupId = request.body?.groupId;
    if (!groupId || typeof groupId !== 'string') return true;

    const group = await this.componentService.findGroupByIdAndPageId(
      groupId,
      request.statusPage.id
    );

    if (!group) {
      throw new NotFoundException('Component group not found');
    }

    return true;
  }
}
