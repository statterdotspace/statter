import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { OnCallScheduleOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentOnCallSchedule = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OnCallScheduleOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.onCallSchedule ?? null;
  }
);
