import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TagOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentTag = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TagOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.tag ?? null;
  }
);
