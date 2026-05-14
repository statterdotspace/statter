import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Requires an active Paddle subscription on the current workspace.
 * Runs after {@link SubscriptionExistsGuard}, which resolves the subscription.
 */
@Injectable()
export class ActiveSubscriptionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    if (!request.subscription?.paddleSubscriptionId) {
      throw new ForbiddenException('No active subscription to cancel');
    }

    return true;
  }
}
