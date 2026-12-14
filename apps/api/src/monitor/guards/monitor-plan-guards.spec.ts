import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { MonitorOrm, MonitorRegion, MonitorType, WorkspaceOrm, WorkspacePlan } from '@statter/database';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { MonitorHeartbeatPlanGuard } from './monitor-heartbeat-plan.guard';
import { MonitorIntervalGuard } from './monitor-interval.guard';
import { MonitorRegionPlanGuard } from './monitor-region-plan.guard';

const ctx = (request: Record<string, unknown>) =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as ExecutionContext;

const workspace = (plan: WorkspacePlan) =>
  ({ id: 'ws', subscription: { plan, status: 'active' }, limits: null }) as unknown as WorkspaceOrm;

const request = (plan: WorkspacePlan, body: unknown, monitor?: Partial<MonitorOrm>) => ({
  user: { id: 'u' },
  workspace: workspace(plan),
  body,
  monitor,
});

describe('monitor plan guards', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  describe('cloud (regression of texts and create behaviour)', () => {
    beforeEach(() => mode.set('cloud'));

    it('interval: create below the minimum keeps the plan text', () => {
      expect(() =>
        new MonitorIntervalGuard().canActivate(ctx(request(WorkspacePlan.FREE, { intervalSeconds: 60 })))
      ).toThrow('Your current plan requires a minimum check interval of 300 seconds');
    });

    it('regions: create above the max keeps the Business text', () => {
      expect(() =>
        new MonitorRegionPlanGuard().canActivate(
          ctx(request(WorkspacePlan.FREE, { regions: [MonitorRegion.EU, MonitorRegion.US] }))
        )
      ).toThrow('Multi-region monitoring is available from the Business plan');
    });

    it('heartbeat: create keeps the Premium text', () => {
      expect(() =>
        new MonitorHeartbeatPlanGuard().canActivate(
          ctx(request(WorkspacePlan.FREE, { type: MonitorType.HEARTBEAT }))
        )
      ).toThrow('Heartbeat monitoring is available from the Premium plan');
    });
  });

  describe('editing an existing monitor', () => {
    beforeEach(() => mode.set('cloud'));

    it('interval: the unchanged value passes, a new faster value does not', () => {
      const guard = new MonitorIntervalGuard();
      const monitor = { intervalSeconds: 60 };
      expect(guard.canActivate(ctx(request(WorkspacePlan.FREE, { intervalSeconds: 60 }, monitor)))).toBe(true);
      expect(() =>
        guard.canActivate(ctx(request(WorkspacePlan.FREE, { intervalSeconds: 30 }, monitor)))
      ).toThrow(ForbiddenException);
      expect(guard.canActivate(ctx(request(WorkspacePlan.FREE, { intervalSeconds: 600 }, monitor)))).toBe(true);
    });

    it('regions: equal or a subset passes, growing does not', () => {
      const guard = new MonitorRegionPlanGuard();
      const monitor = { regions: [MonitorRegion.EU, MonitorRegion.US] };
      const run = (regions: MonitorRegion[]) =>
        guard.canActivate(ctx(request(WorkspacePlan.FREE, { regions }, monitor)));

      expect(run([MonitorRegion.US, MonitorRegion.EU])).toBe(true);
      expect(run([MonitorRegion.EU])).toBe(true);
      expect(() => run([MonitorRegion.EU, MonitorRegion.US, MonitorRegion.ASIA])).toThrow(
        ForbiddenException
      );
      expect(() => run([MonitorRegion.EU, MonitorRegion.ASIA])).toThrow(ForbiddenException);
    });

    it('heartbeat: an existing heartbeat can be edited, but a monitor cannot become one', () => {
      const guard = new MonitorHeartbeatPlanGuard();
      const existing = { type: MonitorType.HEARTBEAT };
      expect(guard.canActivate(ctx(request(WorkspacePlan.FREE, { name: 'x' }, existing)))).toBe(true);
      expect(() =>
        guard.canActivate(
          ctx(request(WorkspacePlan.FREE, { type: MonitorType.HEARTBEAT }, { type: MonitorType.HTTP }))
        )
      ).toThrow(ForbiddenException);
    });
  });

  describe('self-hosted wording', () => {
    beforeEach(() => mode.set('self-hosted'));

    it('talks about the Enterprise license', () => {
      expect(() =>
        new MonitorRegionPlanGuard().canActivate(
          ctx(request(WorkspacePlan.FREE, { regions: [MonitorRegion.EU, MonitorRegion.US] }))
        )
      ).toThrow('An Enterprise license is required for multi-region monitoring');
    });

    it('interval: names the Community edition', () => {
      expect(() =>
        new MonitorIntervalGuard().canActivate(ctx(request(WorkspacePlan.FREE, { intervalSeconds: 1 })))
      ).toThrow(/The Community edition requires a minimum check interval of \d+ seconds; an Enterprise license raises this limit/);
    });
  });
});
