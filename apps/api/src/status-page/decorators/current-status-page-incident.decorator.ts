import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StatusPageIncidentOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentStatusPageIncident = createParamDecorator(
  (_data, ctx: ExecutionContext): StatusPageIncidentOrm | null =>
    ctx.switchToHttp().getRequest<RequestContext>().statusPageIncident ?? null
);
