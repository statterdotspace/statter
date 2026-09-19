import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { NotificationRuleOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentNotificationRule = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): NotificationRuleOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.notificationRule ?? null;
  }
);
