import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageService } from '../services/status-page.service';

/** Resolves `:statusPageId` within the current workspace onto the request. */
@Injectable()
export class StatusPageExistsGuard implements CanActivate {
  constructor(private readonly statusPageService: StatusPageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    const statusPageId = request.params?.['statusPageId'];

    if (!workspaceId) return true;
    if (!statusPageId || typeof statusPageId !== 'string') return true;

    const statusPage = await this.statusPageService.findByIdAndWorkspaceId(
      statusPageId,
      workspaceId
    );

    if (!statusPage) {
      throw new NotFoundException('Status page not found');
    }

    request.statusPage = statusPage;
    return true;
  }
}
