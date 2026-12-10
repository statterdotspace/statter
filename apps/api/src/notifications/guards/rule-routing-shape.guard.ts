import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

interface RoutingBody {
  notificationIds?: unknown;
  integrationTargetIds?: unknown;
  escalationPolicyId?: unknown;
}

const listOf = (value: unknown, fallback: string[]): string[] =>
  Array.isArray(value) ? (value as string[]) : fallback;

@Injectable()
export class RuleRoutingShapeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const body = (request.body ?? {}) as RoutingBody;
    const current = request.notificationRule;

    const notificationIds = listOf(body.notificationIds, current?.notificationIds ?? []);
    const targetIds = listOf(body.integrationTargetIds, current?.integrationTargetIds ?? []);
    const escalationPolicyId =
      body.escalationPolicyId === undefined
        ? (current?.escalationPolicyId ?? null)
        : body.escalationPolicyId;

    if (notificationIds.length > 0 || targetIds.length === 0) return true;

    if (escalationPolicyId) {
      throw new BadRequestException(
        'A rule that only files issues cannot arm an escalation policy — add a notification destination or remove the policy'
      );
    }

    const wasMuting =
      current !== undefined &&
      current.notificationIds.length === 0 &&
      (current.integrationTargetIds ?? []).length === 0;
    if (wasMuting) {
      throw new BadRequestException(
        'This rule silences the notifications it matches; adding issue targets would lift that. Create a separate rule for the issues instead'
      );
    }

    return true;
  }
}
