import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { isUUID } from 'class-validator';

@Injectable()
export class WorkspaceHeaderGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) {
      return true;
    }

    const rawHeader = request.headers['x-workspace-id'];
    const workspaceId = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!workspaceId || typeof workspaceId !== 'string') {
      throw new BadRequestException('x-workspace-id header is required');
    }

    if (!isUUID(workspaceId)) {
      throw new BadRequestException('x-workspace-id must be a valid UUID');
    }

    request.workspaceId = workspaceId;
    return true;
  }
}
