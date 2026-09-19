import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageComponentService } from '../services/status-page-component.service';
import { isString } from 'class-validator';

/** Resolves `:groupId` within the already-resolved status page. */
@Injectable()
export class StatusPageGroupExistsGuard implements CanActivate {
  constructor(private readonly componentService: StatusPageComponentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const groupId = request.params?.['groupId'];
    if (!groupId || !isString(groupId)) return true;

    const group = await this.componentService.findGroupByIdAndPageId(
      groupId,
      request.statusPage.id
    );

    if (!group) {
      throw new NotFoundException('Component group not found');
    }

    request.statusPageGroup = group;
    return true;
  }
}
