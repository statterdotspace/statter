import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageComponentService } from '../services/status-page-component.service';

/** Resolves `:componentId` within the already-resolved status page. */
@Injectable()
export class StatusPageComponentExistsGuard implements CanActivate {
  constructor(private readonly componentService: StatusPageComponentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const componentId = request.params?.['componentId'];
    if (!componentId || typeof componentId !== 'string') return true;

    const component = await this.componentService.findComponentByIdAndPageId(
      componentId,
      request.statusPage.id
    );

    if (!component) {
      throw new NotFoundException('Component not found');
    }

    request.statusPageComponent = component;
    return true;
  }
}
