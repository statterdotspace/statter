import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StatusPageGroupOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentStatusPageGroup = createParamDecorator(
  (_data, ctx: ExecutionContext): StatusPageGroupOrm | null =>
    ctx.switchToHttp().getRequest<RequestContext>().statusPageGroup ?? null
);
