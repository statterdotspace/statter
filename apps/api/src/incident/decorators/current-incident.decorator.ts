import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IncidentOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentIncident = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IncidentOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.incident ?? null;
  }
);
