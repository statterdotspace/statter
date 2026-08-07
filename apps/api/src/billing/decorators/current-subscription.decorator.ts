import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SubscriptionOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentSubscription = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SubscriptionOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.subscription ?? null;
  }
);
