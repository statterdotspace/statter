import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { NotificationChannel } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { CHAT_NOTIFICATION_CHANNELS } from '../../billing/constants/notification-channel-capabilities.constant';
import { requiresLicenseMessage } from '../../billing/helpers/entitlement-message';
import { getNotificationChannelCapabilities } from '../../billing/helpers/get-notification-channel-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';

/**
 * Keeps the team-chat destinations behind the Premium plan. Only fires when the
 * write actually names one of them — every other channel is untouched on every
 * plan. There is nothing to check on update: a destination's channel is fixed
 * when it is created.
 */
@Injectable()
export class NotificationChannelPlanGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    const body = (request.body ?? {}) as { channel?: NotificationChannel };
    if (!body.channel || !CHAT_NOTIFICATION_CHANNELS.includes(body.channel)) return true;

    if (!getNotificationChannelCapabilities(getWorkspacePlan(request.workspace)).chatChannels) {
      throw new ForbiddenException(
        requiresLicenseMessage(
          'Team chat notifications are available from the Premium plan',
          'team chat notifications'
        )
      );
    }

    return true;
  }
}
