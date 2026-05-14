import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { EventEntity } from '@paddle/paddle-node-sdk';
import { RequestContext } from '../../core/types/request-context.types';

export const PaddleEvent = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): EventEntity | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.paddleEvent ?? null;
  }
);
