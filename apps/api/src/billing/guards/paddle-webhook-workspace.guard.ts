import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Extracts `workspaceId` from the Paddle event's `customData` and stores it
 * on `request.workspaceId`. When the value is missing the guard logs a
 * warning and passes — the handler treats a missing id as a no-op so that
 * Paddle still receives a 200 response and doesn't retry.
 * Runs after {@link PaddleWebhookSignatureGuard} which populates
 * `request.paddleEvent`.
 */
@Injectable()
export class PaddleWebhookWorkspaceGuard implements CanActivate {
  private readonly logger = new Logger(PaddleWebhookWorkspaceGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();
    const event = request.paddleEvent;
    if (!event) return true;

    const data = event.data as { id?: string; customData?: Record<string, unknown> | null };
    const workspaceId = data.customData?.['workspaceId'];

    if (typeof workspaceId !== 'string' || !workspaceId) {
      this.logger.warn(`Paddle event ${data.id ?? '<unknown>'} has no workspaceId in customData`);
      return true;
    }

    request.workspaceId = workspaceId;
    return true;
  }
}
