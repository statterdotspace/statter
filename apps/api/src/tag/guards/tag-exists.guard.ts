import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { TagService } from '../tag.service';

@Injectable()
export class TagExistsGuard implements CanActivate {
  constructor(private readonly tagService: TagService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const tagId = request.params?.['tagId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!tagId || typeof tagId !== 'string' || !workspaceId) return true;

    const tag = await this.tagService.findByIdAndWorkspaceId(tagId, workspaceId);

    if (!tag) throw new NotFoundException('Tag not found');

    request.tag = tag;
    return true;
  }
}
