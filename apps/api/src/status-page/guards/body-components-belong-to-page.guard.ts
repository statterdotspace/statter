import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageComponentService } from '../services/status-page-component.service';

/**
 * Validates `componentIds` in the body against the current status page and
 * resolves them onto the request, so the controller can attach the exact
 * component entities to an incident without a second round trip.
 *
 * An absent `componentIds` resolves to an empty set — an incident may name no
 * components. An empty array does the same (used to clear the set on update).
 */
@Injectable()
export class BodyComponentsBelongToPageGuard implements CanActivate {
  constructor(private readonly componentService: StatusPageComponentService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    // Guards run before the validation pipe, so the body is still untyped —
    // keep only the string ids and let the DTO reject anything malformed later.
    const rawIds = (request.body as { componentIds?: unknown })?.componentIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      request.statusPageComponents = [];
      return true;
    }

    const componentIds = rawIds.filter((id): id is string => typeof id === 'string');
    const components = await this.componentService.findComponentsByIds(
      componentIds,
      request.statusPage.id
    );

    if (components.length !== new Set(componentIds).size) {
      throw new BadRequestException('One or more components do not belong to this status page');
    }

    request.statusPageComponents = components;
    return true;
  }
}
