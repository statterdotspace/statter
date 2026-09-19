import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { EscalationPolicyService } from '../services/escalation-policy.service';

@Injectable()
export class EscalationPolicyExistsGuard implements CanActivate {
  constructor(private readonly escalationPolicyService: EscalationPolicyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const policyId = request.params?.['policyId'];
    const workspaceId = request.workspace?.id ?? request.workspaceId;

    if (!policyId || typeof policyId !== 'string' || !workspaceId) return true;

    const policy = await this.escalationPolicyService.findByIdAndWorkspaceId(policyId, workspaceId);
    if (!policy) throw new NotFoundException('Escalation policy not found');

    request.escalationPolicy = policy;
    return true;
  }
}
