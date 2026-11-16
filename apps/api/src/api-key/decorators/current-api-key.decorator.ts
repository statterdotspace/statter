import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { ApiKeyOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentApiKey = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ApiKeyOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.apiKey ?? null;
  }
);
