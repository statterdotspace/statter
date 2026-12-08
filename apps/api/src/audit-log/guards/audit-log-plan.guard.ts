import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { getAuditLogCapabilities } from '../../billing/helpers/get-audit-log-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';

@Injectable()
export class AuditLogPlanGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.workspace) return true;

    if (!getAuditLogCapabilities(getWorkspacePlan(request.workspace)).enabled) {
      throw new ForbiddenException('Audit logs are available on the Enterprise plan');
    }

    return true;
  }
}
