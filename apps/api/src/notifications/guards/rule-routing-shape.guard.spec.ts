import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { RuleRoutingShapeGuard } from './rule-routing-shape.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('RuleRoutingShapeGuard', () => {
  const guard = new RuleRoutingShapeGuard();
  const check = (body: Record<string, unknown>, notificationRule?: Record<string, unknown>) =>
    guard.canActivate(contextFor({ user: {}, body, notificationRule }));

  it('accepts notification rules, mixed rules and issue-only rules', () => {
    expect(check({ notificationIds: ['n1'], escalationPolicyId: 'p1' })).toBe(true);
    expect(
      check({ notificationIds: ['n1'], integrationTargetIds: ['t1'], escalationPolicyId: 'p1' })
    ).toBe(true);
    expect(check({ notificationIds: [], integrationTargetIds: ['t1'] })).toBe(true);
  });

  it('refuses an escalation policy on an issue-only rule', () => {
    expect(() =>
      check({ notificationIds: [], integrationTargetIds: ['t1'], escalationPolicyId: 'p1' })
    ).toThrow(BadRequestException);
    expect(() =>
      check(
        { integrationTargetIds: ['t1'] },
        { notificationIds: [], integrationTargetIds: ['t0'], escalationPolicyId: 'p1' }
      )
    ).toThrow(/escalation policy/);
  });

  it('refuses to turn a muting rule into an issue rule', () => {
    const muting = { notificationIds: [], integrationTargetIds: [], escalationPolicyId: null };

    expect(() => check({ integrationTargetIds: ['t1'] }, muting)).toThrow(/silences/);
    expect(check({ integrationTargetIds: ['t1'], notificationIds: ['n1'] }, muting)).toBe(true);
    expect(check({ name: 'renamed' }, muting)).toBe(true);
  });

  it('leaves unauthenticated requests to the auth guard', () => {
    expect(
      guard.canActivate(
        contextFor({
          body: { escalationPolicyId: 'p1', integrationTargetIds: ['t1'], notificationIds: [] },
        })
      )
    ).toBe(true);
  });
});
