import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { ProjectMemberService } from '../project-member.service';

@Injectable()
export class ProjectMemberExistsGuard implements CanActivate {
  constructor(private readonly projectMemberService: ProjectMemberService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const memberId = request.params?.['memberId'];
    const projectId = request.project?.id;

    if (!memberId || typeof memberId !== 'string' || !projectId) return true;

    const member = await this.projectMemberService.findByIdAndProjectId(memberId, projectId);
    if (!member) {
      throw new NotFoundException('Project member not found');
    }

    request.projectMember = member;
    return true;
  }
}
