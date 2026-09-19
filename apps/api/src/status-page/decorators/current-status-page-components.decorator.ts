import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StatusPageComponentOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

/** The components resolved from the request body by BodyComponentsBelongToPageGuard. */
export const CurrentStatusPageComponents = createParamDecorator(
  (_data, ctx: ExecutionContext): StatusPageComponentOrm[] =>
    ctx.switchToHttp().getRequest<RequestContext>().statusPageComponents ?? []
);
