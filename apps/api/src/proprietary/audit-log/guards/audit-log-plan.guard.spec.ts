// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { WorkspacePlan } from '@statter/database';
import { AuditLogPlanGuard } from './audit-log-plan.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('AuditLogPlanGuard', () => {
  const guard = new AuditLogPlanGuard();

  it('lets an unauthenticated or workspace-less request through for the next guard', () => {
    expect(guard.canActivate(contextFor({}))).toBe(true);
    expect(guard.canActivate(contextFor({ user: {} }))).toBe(true);
  });

  it('rejects a non-Enterprise workspace', () => {
    const request = {
      user: {},
      workspace: { subscription: { plan: WorkspacePlan.BUSINESS, status: 'active' } },
    };

    expect(() => guard.canActivate(contextFor(request))).toThrow(ForbiddenException);
  });

  it('lets an Enterprise workspace through', () => {
    const request = {
      user: {},
      workspace: { subscription: { plan: WorkspacePlan.ENTERPRISE, status: 'active' } },
    };

    expect(guard.canActivate(contextFor(request))).toBe(true);
  });
});
