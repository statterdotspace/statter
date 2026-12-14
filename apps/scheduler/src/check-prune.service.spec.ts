import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckOrm, CheckRollupDailyOrm, MonitorOrm } from '@statter/database';
import { PLAN_HISTORY_DAYS, resetDeploymentModeForTests } from '@statter/utils';
import { Repository } from 'typeorm';
import { CheckPruneService } from './check-prune.service';
import { EditionService } from './edition.service';

const DAY = 24 * 60 * 60 * 1000;
const ymd = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

const setup = (edition: Record<string, unknown>, configuredDays?: number) => {
  const page = [{ monitorId: 'm1', plan: 'free', status: 'active', lastRolledDay: ymd(-1) }];
  const monitorQb = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValueOnce(page).mockResolvedValue([]),
  };
  const makeRepo = () => {
    const sub = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getQuery: jest.fn().mockReturnValue('SELECT 1'),
    };
    const deletion = {
      delete: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    return {
      sub,
      deletion,
      repo: { createQueryBuilder: jest.fn((alias?: string) => (alias ? sub : deletion)) },
    };
  };
  const checks = makeRepo();
  const rollups = makeRepo();
  const resolve = jest.fn().mockResolvedValue({ activated: true, ...edition });
  const config = { get: jest.fn().mockReturnValue(configuredDays) };
  const service = new CheckPruneService(
    checks.repo as unknown as Repository<CheckOrm>,
    rollups.repo as unknown as Repository<CheckRollupDailyOrm>,
    { createQueryBuilder: jest.fn(() => monitorQb) } as unknown as Repository<MonitorOrm>,
    { resolve } as unknown as EditionService,
    config as unknown as ConfigService
  );
  return { service, checks, rollups, resolve };
};

const rollupCutoff = (rollups: ReturnType<typeof setup>['rollups']) =>
  (rollups.deletion.setParameters.mock.calls[0]?.[0] as { cutoffDay: string } | undefined)
    ?.cutoffDay;

describe('CheckPruneService edition handling', () => {
  const original = process.env['DEPLOYMENT_MODE'];
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  const useMode = (mode: string) => {
    process.env['DEPLOYMENT_MODE'] = mode;
    resetDeploymentModeForTests();
  };

  it('cloud: keeps the plan window and never reads the license', async () => {
    useMode('cloud');
    const { service, rollups, resolve } = setup({ edition: 'community', state: 'none' });

    await service.run();

    expect(resolve).not.toHaveBeenCalled();
    expect(rollupCutoff(rollups)).toBe(ymd(-PLAN_HISTORY_DAYS.free));
  });

  it('self-hosted community: 30 days even if configured higher', async () => {
    useMode('self-hosted');
    const { service, rollups } = setup({ edition: 'community', state: 'none' }, 400);

    await service.run();

    expect(rollupCutoff(rollups)).toBe(ymd(-30));
  });

  it('self-hosted enterprise: configured days, else 365', async () => {
    useMode('self-hosted');
    const a = setup({ edition: 'enterprise', state: 'active' }, 90);
    await a.service.run();
    expect(rollupCutoff(a.rollups)).toBe(ymd(-90));

    const b = setup({ edition: 'enterprise', state: 'active' });
    await b.service.run();
    expect(rollupCutoff(b.rollups)).toBe(ymd(-365));
  });

  it('self-hosted enterprise: the license historyDays beats the env value', async () => {
    useMode('self-hosted');
    const withLimit = setup(
      { edition: 'enterprise', state: 'active', limits: { historyDays: 1000 } },
      90
    );
    await withLimit.service.run();
    expect(rollupCutoff(withLimit.rollups)).toBe(ymd(-1000));

    const emptyEnv = setup({ edition: 'enterprise', state: 'active', limits: { historyDays: 1000 } });
    await emptyEnv.service.run();
    expect(rollupCutoff(emptyEnv.rollups)).toBe(ymd(-1000));

    const noLimit = setup({ edition: 'enterprise', state: 'active', limits: {} }, 90);
    await noLimit.service.run();
    expect(rollupCutoff(noLimit.rollups)).toBe(ymd(-90));
  });

  it.each(['expired', 'revoked', 'offline_expired'])(
    'self-hosted, license %s: skips rollup pruning with a warning, raw still pruned',
    async (state) => {
      useMode('self-hosted');
      const { service, checks, rollups } = setup({ edition: 'community', state });

      const totals = await service.run();

      expect(rollups.deletion.execute).not.toHaveBeenCalled();
      expect(checks.deletion.execute).toHaveBeenCalled();
      expect(totals.rollupDays).toBe(0);
      expect(totals.rawChecks).toBe(1);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`state=${state}`));
    }
  );

  it('self-hosted, invalid after activation: skips rollup pruning; never-activated invalid does not', async () => {
    useMode('self-hosted');
    const lost = setup({ edition: 'community', state: 'invalid', activated: true });
    await lost.service.run();
    expect(lost.rollups.deletion.execute).not.toHaveBeenCalled();

    const fresh = setup({ edition: 'community', state: 'invalid', activated: false });
    await fresh.service.run();
    expect(fresh.rollups.deletion.execute).toHaveBeenCalled();
  });

  it('self-hosted, license state unreadable: skips rollup pruning with an error log', async () => {
    useMode('self-hosted');
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { service, checks, rollups, resolve } = setup({ edition: 'community', state: 'none' });
    resolve.mockRejectedValue(new Error('db down'));

    await service.run();

    expect(rollups.deletion.execute).not.toHaveBeenCalled();
    expect(checks.deletion.execute).toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('license state'), expect.any(Error));
  });

  it('self-hosted, no token (state none, not activated): community pruning as before', async () => {
    useMode('self-hosted');
    const { service, rollups } = setup({ edition: 'community', state: 'none', activated: false });

    await service.run();

    expect(rollups.deletion.execute).toHaveBeenCalled();
  });
});
