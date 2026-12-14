import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { setEditionState } from '../lib/edition-state';
import { useDeploymentMode } from '../lib/test-mode';
import { FeatureGuard } from './feature.guard';

const contextWith = (request: Record<string, unknown>) =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const guardRequiring = (feature: LicenseFeature | undefined) =>
  new FeatureGuard({ getAllAndOverride: () => feature } as unknown as Reflector);

const workspaceOn = (plan: WorkspacePlan) => ({ subscription: { plan, status: 'active' } });

describe('FeatureGuard', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  it('passes routes without metadata', () => {
    expect(guardRequiring(undefined).canActivate(contextWith({ user: {} }))).toBe(true);
  });

  it('passes while the user is not resolved yet', () => {
    mode.set('self-hosted');
    expect(guardRequiring(LicenseFeature.SSO).canActivate(contextWith({}))).toBe(true);
  });

  describe('self-hosted', () => {
    beforeEach(() => mode.set('self-hosted'));

    it('rejects community with an Enterprise license message', () => {
      expect(() =>
        guardRequiring(LicenseFeature.ESCALATION_POLICIES).canActivate(contextWith({ user: {} }))
      ).toThrow(new ForbiddenException('Escalation policies requires an Enterprise license'));
    });

    it('allows an active enterprise license', () => {
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [LicenseFeature.ESCALATION_POLICIES],
        expiresAt: null,
        graceEndsAt: null,
      });
      expect(
        guardRequiring(LicenseFeature.ESCALATION_POLICIES).canActivate(contextWith({ user: {} }))
      ).toBe(true);
    });

    it('rejects a feature the license token does not list', () => {
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [LicenseFeature.AUDIT_LOG],
        expiresAt: null,
        graceEndsAt: null,
      });
      expect(() =>
        guardRequiring(LicenseFeature.ESCALATION_POLICIES).canActivate(contextWith({ user: {} }))
      ).toThrow(ForbiddenException);
    });
  });

  describe('cloud', () => {
    beforeEach(() => mode.set('cloud'));

    it('passes while the workspace is not resolved yet', () => {
      expect(guardRequiring(LicenseFeature.SSO).canActivate(contextWith({ user: {} }))).toBe(true);
    });

    it('rejects a plan without the feature', () => {
      expect(() =>
        guardRequiring(LicenseFeature.SSO).canActivate(
          contextWith({ user: {}, workspace: workspaceOn(WorkspacePlan.BUSINESS) })
        )
      ).toThrow(new ForbiddenException('Single sign-on requires a plan upgrade'));
    });

    it('allows the free plan to use escalation policies as before', () => {
      expect(
        guardRequiring(LicenseFeature.ESCALATION_POLICIES).canActivate(
          contextWith({ user: {}, workspace: workspaceOn(WorkspacePlan.FREE) })
        )
      ).toBe(true);
    });

    it('allows a plan that includes the feature', () => {
      expect(
        guardRequiring(LicenseFeature.SSO).canActivate(
          contextWith({ user: {}, workspace: workspaceOn(WorkspacePlan.ENTERPRISE) })
        )
      ).toBe(true);
    });
  });
});
