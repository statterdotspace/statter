import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { BillingService } from '../billing.service';

/**
 * Resolves the current workspace's subscription onto the request.
 * A workspace may legitimately have no subscription (free plan), so this
 * guard never throws — it only attaches when one exists. Endpoints that
 * require an active subscription rely on {@link ActiveSubscriptionGuard}.
 */
@Injectable()
export class SubscriptionExistsGuard implements CanActivate {
  constructor(private readonly billingService: BillingService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const workspaceId = request.workspace?.id ?? request.workspaceId;
    if (!workspaceId) return true;

    const subscription = await this.billingService.findByWorkspaceId(workspaceId);
    if (subscription) {
      request.subscription = subscription;
    }

    return true;
  }
}
