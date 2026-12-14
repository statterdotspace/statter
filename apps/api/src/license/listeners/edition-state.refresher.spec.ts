import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstanceLicenseOrm } from '@statter/database';
import { EDITION_TIER_CHANGED_EVENT } from '../events/edition-tier-changed.event';
import {
  getConfiguredHistoryDays,
  getEditionState,
  resetEditionState,
} from '../../core/lib/edition-state';
import { sealLicenseToken } from '../lib/license-token-codec';
import { LicenseService } from '../license.service';
import { signLicense, trustTestKey, untrustTestKey } from '../testing/license-fixtures';
import { EditionStateRefresher } from './edition-state.refresher';

const SECRETS_KEY = Buffer.alloc(32, 7).toString('base64');

describe('EditionStateRefresher', () => {
  const token = signLicense();
  const rowWith = (overrides: Partial<InstanceLicenseOrm>) =>
    ({
      id: 1,
      instanceId: 'instance-1',
      licenseToken: null,
      lastValidatedAt: null,
      revokedAt: null,
      ...overrides,
    }) as InstanceLicenseOrm;

  const setup = (rows: InstanceLicenseOrm[], config: Record<string, unknown> = {}) => {
    const service = {
      ensureRow: jest.fn(),
      saveActivation: jest.fn().mockResolvedValue(undefined),
    };
    rows.forEach((value) => service.ensureRow.mockResolvedValueOnce(value));
    const emitAsync = jest.fn().mockResolvedValue([]);
    const refresher = new EditionStateRefresher(
      service as unknown as LicenseService,
      {
        get: (key: string) => ({ 'monitorSecrets.key': SECRETS_KEY, ...config })[key],
      } as unknown as ConfigService,
      { emitAsync } as unknown as EventEmitter2
    );
    return { refresher, service, emitAsync };
  };

  beforeEach(() => trustTestKey());
  afterEach(() => {
    untrustTestKey();
    resetEditionState();
  });

  it('publishes community when there is no license', async () => {
    const { refresher } = setup([rowWith({})]);
    await refresher.refresh();
    expect(getEditionState()).toMatchObject({ edition: 'community', state: 'none' });
  });

  it('publishes enterprise for a sealed, recently validated license', async () => {
    const { refresher } = setup([
      rowWith({ licenseToken: sealLicenseToken(token, SECRETS_KEY), lastValidatedAt: new Date() }),
    ]);
    await refresher.refresh();
    expect(getEditionState()).toMatchObject({ edition: 'enterprise', state: 'active' });
  });

  it('reads a token stored without encryption', async () => {
    const { refresher } = setup([rowWith({ licenseToken: token, lastValidatedAt: new Date() })]);
    await refresher.refresh();
    expect(getEditionState().edition).toBe('enterprise');
  });

  it('publishes revoked as community', async () => {
    const { refresher } = setup([
      rowWith({ licenseToken: token, lastValidatedAt: new Date(), revokedAt: new Date() }),
    ]);
    await refresher.refresh();
    expect(getEditionState()).toMatchObject({ edition: 'community', state: 'revoked' });
  });

  it('degrades to community when the stored token cannot be decrypted', async () => {
    const { refresher } = setup([
      rowWith({
        licenseToken: sealLicenseToken(token, Buffer.alloc(32, 9).toString('base64')),
        lastValidatedAt: new Date(),
      }),
    ]);
    await refresher.refresh();
    expect(getEditionState().edition).toBe('community');
  });

  it('seeds the row from LICENSE_KEY and waits for the first validation', async () => {
    const seeded = rowWith({ licenseToken: sealLicenseToken(token, SECRETS_KEY) });
    const { refresher, service } = setup([rowWith({}), seeded], {
      'deployment.licenseKey': ` ${token} `,
    });

    await refresher.refresh();

    expect(service.saveActivation).toHaveBeenCalledWith(
      expect.objectContaining({ activatedAt: null, validatedAt: null, userId: null })
    );
    expect(getEditionState()).toMatchObject({ edition: 'community', state: 'offline_expired' });
  });

  it('does not re-seed LICENSE_KEY after the license was deactivated', async () => {
    const { refresher, service } = setup([rowWith({}), rowWith({})], {
      'deployment.licenseKey': token,
    });
    await refresher.refresh(); // bootstrap: env seeds (the mocked row stays empty)
    expect(service.saveActivation).toHaveBeenCalledTimes(1);

    service.ensureRow.mockResolvedValue(rowWith({}));
    await refresher.refresh();
    expect(service.saveActivation).toHaveBeenCalledTimes(1);
    expect(getEditionState().edition).toBe('community');
  });

  it('prefers the stored license over LICENSE_KEY', async () => {
    const { refresher, service } = setup([rowWith({ licenseToken: token })], {
      'deployment.licenseKey': 'x',
    });
    await refresher.refresh();
    expect(service.saveActivation).not.toHaveBeenCalled();
  });

  it('keeps the last known edition when the database fails', async () => {
    const { refresher, service } = setup([
      rowWith({ licenseToken: token, lastValidatedAt: new Date() }),
    ]);
    await refresher.refresh();
    service.ensureRow.mockRejectedValueOnce(new Error('db down'));
    await refresher.refresh();
    expect(getEditionState().edition).toBe('enterprise');
  });

  describe('EDITION_TIER_CHANGED_EVENT', () => {
    const enterpriseRow = () =>
      rowWith({ licenseToken: sealLicenseToken(token, SECRETS_KEY), lastValidatedAt: new Date() });

    it('announces once after the first refresh, even without a change', async () => {
      const { refresher, emitAsync } = setup([rowWith({}), rowWith({})]);
      await refresher.refresh();
      await refresher.refresh();
      expect(emitAsync).toHaveBeenCalledTimes(1);
      expect(emitAsync).toHaveBeenCalledWith(EDITION_TIER_CHANGED_EVENT, {
        from: 'community',
        to: 'community',
      });
    });

    it('announces when the tier goes up and down', async () => {
      const { refresher, emitAsync } = setup([
        rowWith({}),
        enterpriseRow(),
        enterpriseRow(),
        rowWith({ licenseToken: token, lastValidatedAt: new Date(), revokedAt: new Date() }),
      ]);
      await refresher.refresh();
      await refresher.refresh();
      await refresher.refresh();
      await refresher.refresh();

      expect(emitAsync.mock.calls.map(([, event]) => event)).toEqual([
        { from: 'community', to: 'community' },
        { from: 'community', to: 'enterprise' },
        { from: 'enterprise', to: 'community' },
      ]);
    });

    it('does not announce when the database fails', async () => {
      const { refresher, service, emitAsync } = setup([]);
      service.ensureRow.mockRejectedValue(new Error('db down'));
      await refresher.refresh();
      expect(emitAsync).not.toHaveBeenCalled();
    });

    it('only logs a failing listener', async () => {
      const { refresher, emitAsync } = setup([rowWith({})]);
      emitAsync.mockRejectedValueOnce(new Error('boom'));
      await expect(refresher.refresh()).resolves.toBeUndefined();
    });
  });

  it('copies the configured history window at bootstrap, before the first refresh', async () => {
    const { refresher } = setup([rowWith({})], { 'deployment.historyDays': 14 });
    await refresher.onApplicationBootstrap();
    expect(getConfiguredHistoryDays()).toBe(14);
    expect(getEditionState().state).toBe('none');
  });
});
