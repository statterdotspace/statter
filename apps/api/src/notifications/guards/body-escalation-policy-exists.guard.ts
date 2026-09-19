import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { EscalationPolicyService } from '../services/escalation-policy.service';

/**
 * Resolves an escalation policy referenced by `escalationPolicyId` in the
 * request body. The reference is optional — a rule may deliver without arming
 * a ladder — so the guard only acts when one is present.
 */
@Injectable()
export class BodyEscalationPolicyExistsGuard implements CanActivate {
  constructor(private readonly escalationPolicyService: EscalationPolicyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const policyId = request.body?.['escalationPolicyId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!policyId || typeof policyId !== 'string' || !workspaceId) return true;

    const policy = await this.escalationPolicyService.findByIdAndWorkspaceId(policyId, workspaceId);
    if (!policy) throw new NotFoundException('Escalation policy not found in workspace');

    request.escalationPolicy = policy;
    return true;
  }
}
