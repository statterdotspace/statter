import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { MaintenanceWindowOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentMaintenanceWindow = createParamDecorator(
  (_data, ctx: ExecutionContext): MaintenanceWindowOrm | null =>
    ctx.switchToHttp().getRequest<RequestContext>().maintenanceWindow ?? null
);
