import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { NotificationOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentNotification = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): NotificationOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.notification ?? null;
  }
);
