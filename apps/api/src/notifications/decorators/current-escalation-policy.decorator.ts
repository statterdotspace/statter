import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { EscalationPolicyOrm } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentEscalationPolicy = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): EscalationPolicyOrm | null => {
    const request = ctx.switchToHttp().getRequest<RequestContext>();
    return request.escalationPolicy ?? null;
  }
);
