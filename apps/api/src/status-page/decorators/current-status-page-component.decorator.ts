import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StatusPageComponentOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentStatusPageComponent = createParamDecorator(
  (_data, ctx: ExecutionContext): StatusPageComponentOrm | null =>
    ctx.switchToHttp().getRequest<RequestContext>().statusPageComponent ?? null
);
