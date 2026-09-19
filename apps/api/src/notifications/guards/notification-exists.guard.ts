import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { NotificationsService } from '../services/notifications.service';

/**
 * Resolves the notification identified by the `notificationId` route param
 * and verifies it belongs to the current workspace.
 */
@Injectable()
export class NotificationExistsGuard implements CanActivate {
  constructor(private readonly notificationsService: NotificationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const notificationId = request.params?.['notificationId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!notificationId || typeof notificationId !== 'string' || !workspaceId) return true;

    const notification = await this.notificationsService.findById(notificationId);
    if (!notification || notification.workspaceId !== workspaceId) {
      throw new NotFoundException('Notification not found');
    }

    request.notification = notification;
    return true;
  }
}
