import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { ProjectService } from '../project.service';

@Injectable()
export class OptionalBodyProjectExistsGuard implements CanActivate {
  constructor(private readonly projectService: ProjectService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const projectId = request.body?.['projectId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!workspaceId) return true;
    if (!projectId) return true;

    if (typeof projectId !== 'string') {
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
