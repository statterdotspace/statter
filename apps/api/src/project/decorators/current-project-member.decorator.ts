import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

export const CurrentProjectMember = createParamDecorator((_data, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<RequestContext>().projectMember ?? null;
});
