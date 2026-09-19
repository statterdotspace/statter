import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { getWorkspaceLimits } from '../../workspace/helpers/workspace-entitlement';
import { ProjectService } from '../project.service';

@Injectable()
export class ProjectLimitGuard implements CanActivate {
  constructor(private readonly projectService: ProjectService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const projectCount = await this.projectService.countByWorkspaceId(request.workspace.id);

    if (projectCount >= getWorkspaceLimits(request.workspace).maxProjects) {
      throw new ForbiddenException('Project limit reached for your current plan');
    }

    return true;
  }
}
