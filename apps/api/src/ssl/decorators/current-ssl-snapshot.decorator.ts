import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SslSnapshotOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentSslSnapshot = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SslSnapshotOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.sslSnapshot ?? null;
  }
);
