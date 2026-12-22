import { WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { getEffectivePlan, getSelfHostedTier } from '../../billing/helpers/get-effective-plan';
import { setEditionState } from '../../core/lib/edition-state';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { getWorkspaceLimits, getWorkspacePlan } from './workspace-entitlement';

const workspace = (plan?: WorkspacePlan, limits?: Partial<WorkspaceOrm['limits']>) =>
  ({
    subscription: plan ? { plan, status: 'active' } : null,
    limits: limits ?? null,
  }) as unknown as WorkspaceOrm;

describe('workspace entitlement', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  describe('cloud (regression)', () => {
    beforeEach(() => mode.set('cloud'));

    it.each([
      [
        WorkspacePlan.FREE,
        { maxMembers: 1, maxMonitors: 5, minIntervalSeconds: 300, historyDays: 30 },
      ],
      [
        WorkspacePlan.PREMIUM,
        { maxMembers: 5, maxMonitors: 50, minIntervalSeconds: 60, historyDays: 90 },
      ],
      [
        WorkspacePlan.BUSINESS,
        { maxMembers: 100, maxMonitors: 200, minIntervalSeconds: 30, historyDays: 365 },
      ],
      [
        WorkspacePlan.ENTERPRISE,
        { maxMembers: 1000, maxMonitors: 100000, minIntervalSeconds: 30, historyDays: 3650 },
      ],
    ])('keeps %s plan and limits', (plan, expected) => {
      expect(getWorkspacePlan(workspace(plan))).toBe(plan);
      expect(getWorkspaceLimits(workspace(plan))).toEqual(expected);
    });

    it('treats a workspace without an entitling subscription as free', () => {
      expect(getEffectivePlan(null)).toBe(WorkspacePlan.FREE);
      expect(getEffectivePlan({ plan: WorkspacePlan.BUSINESS, status: 'canceled' } as never)).toBe(
        WorkspacePlan.FREE
      );
    });

    it('still honours the stored per-workspace limits', () => {
      expect(
        getWorkspaceLimits(workspace(WorkspacePlan.PREMIUM, { maxMembers: 7, maxMonitors: 9 }))
      ).toMatchObject({ maxMembers: 7, maxMonitors: 9 });
    });

    it('ignores the edition holder', () => {
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
      });
      expect(getWorkspacePlan(workspace())).toBe(WorkspacePlan.FREE);
    });
  });

  describe('self-hosted', () => {
    beforeEach(() => mode.set('self-hosted'));

    it('is community without a license, whatever the subscription says', () => {
      expect(getSelfHostedTier()).toBe('community');
      expect(getWorkspacePlan(workspace(WorkspacePlan.BUSINESS))).toBe('community');
      expect(getWorkspaceLimits(workspace())).toEqual({
        maxMembers: 10,
        maxMonitors: 50,
        minIntervalSeconds: 60,
        historyDays: 30,
      });
    });

    it('ignores stored workspace limits', () => {
      expect(getWorkspaceLimits(workspace(undefined, { maxMonitors: 1 })).maxMonitors).toBe(50);
    });

    it('is enterprise with an active license and applies license limits', () => {
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
        limits: { maxMonitors: 250, historyDays: 400 },
      });
      expect(getWorkspacePlan(workspace())).toBe(WorkspacePlan.ENTERPRISE);
      expect(getWorkspaceLimits(workspace())).toEqual({
        maxMembers: 1000,
        maxMonitors: 250,
        minIntervalSeconds: 30,
        historyDays: 400,
      });
    });

    it('falls back to community when the license is lost', () => {
      setEditionState({
        edition: 'community',
        state: 'expired',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
      });
      expect(getWorkspacePlan(workspace())).toBe('community');
    });
  });
});
