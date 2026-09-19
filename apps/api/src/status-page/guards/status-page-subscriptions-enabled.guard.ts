import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/** Rejects subscribe attempts on a page that has subscriptions switched off. */
@Injectable()
export class StatusPageSubscriptionsEnabledGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.statusPage) return true;

    if (!request.statusPage.subscriptionsEnabled) {
      throw new ForbiddenException('Subscriptions are disabled for this status page');
    }

    return true;
  }
}
