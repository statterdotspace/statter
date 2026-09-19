import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StatusPageOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentStatusPage = createParamDecorator(
  (_data, ctx: ExecutionContext): StatusPageOrm | null =>
    ctx.switchToHttp().getRequest<RequestContext>().statusPage ?? null
);
