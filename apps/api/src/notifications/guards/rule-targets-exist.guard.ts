import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationsService } from '../services/notifications.service';

/**
 * A rule may only point at destinations that exist in this workspace.
 * Catching it here means a routing rule can never be saved aiming at a channel
 * that was deleted — which would look like a silent alert during an outage.
 */
@Injectable()
export class RuleTargetsExistGuard implements CanActivate {
  constructor(private readonly notificationsService: NotificationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const notificationIds = request.body?.['notificationIds'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (notificationIds === undefined || !workspaceId) return true;
    if (!Array.isArray(notificationIds)) {
      throw new BadRequestException('notificationIds must be an array');
    }
    if (notificationIds.length === 0) return true;

    const found = await this.notificationsService.findEnabledByIds(
      workspaceId,
      notificationIds as string[]
    );

    if (found.length !== new Set(notificationIds).size) {
      throw new NotFoundException(
        'One or more notification destinations do not exist in this workspace or are disabled'
      );
    }

    return true;
  }
}
