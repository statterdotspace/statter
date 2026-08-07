import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { ProjectService } from '../project.service';

/**
 * Resolves the project referenced by `projectId` in the request body and
 * verifies it belongs to the current workspace. Required — a missing or
 * invalid `projectId` throws NotFound. Use on write endpoints that take
 * the project id from the request body.
 */
@Injectable()
export class BodyProjectExistsGuard implements CanActivate {
  constructor(private readonly projectService: ProjectService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const projectId = request.body?.['projectId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!workspaceId) return true;
    if (!projectId || typeof projectId !== 'string') {
      throw new NotFoundException('Project not found in workspace');
    }

    const project = await this.projectService.findByIdAndWorkspaceId(projectId, workspaceId);
    if (!project) {
      throw new NotFoundException('Project not found in workspace');
    }

    request.project = project;
    return true;
  }
}
