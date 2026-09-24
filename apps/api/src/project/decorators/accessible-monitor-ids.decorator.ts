import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * The monitor ids the current user may access, or `null` when unrestricted.
 * Populated by ProjectScopeGuard.
 */
export const AccessibleMonitorIds = createParamDecorator(
  (_data, ctx: ExecutionContext): string[] | null => {
    return ctx.switchToHttp().getRequest<RequestContext>().accessibleMonitorIds ?? null;
  }
);
