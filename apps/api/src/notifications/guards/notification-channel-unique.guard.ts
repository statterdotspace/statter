import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { NotificationChannel } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationsService } from '../notifications.service';

/**
 * Ensures the current workspace doesn't yet have an notification for the
 * channel supplied in the request body. Throws Conflict when one exists.
 */
@Injectable()
export class NotificationChannelUniqueGuard implements CanActivate {
  constructor(private readonly notificationsService: NotificationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    const channel = request.body?.['channel'] as NotificationChannel | undefined;

    if (!workspaceId || !channel) return true;

    const existing = await this.notificationsService.findByWorkspaceAndChannel(
      workspaceId,
      channel
    );
    if (existing) {
      throw new ConflictException(`Notification for channel "${channel}" already exists`);
    }

    return true;
  }
}
