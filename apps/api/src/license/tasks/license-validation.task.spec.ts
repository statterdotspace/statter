import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstanceLicenseOrm } from '@statter/database';
import { resetEditionState, setEditionState } from '../../core/lib/edition-state';
import { LICENSE_CHANGED_EVENT } from '../events/license-changed.event';
import { LicenseServerClient, LicenseServerError } from '../lib/license-server.client';
import { openLicenseToken } from '../lib/license-token-codec';
import { LicenseService } from '../license.service';
import { signLicense, trustTestKey, untrustTestKey } from '../testing/license-fixtures';
import { LicenseValidationTask, licenseJitterMs } from './license-validation.task';

describe('LicenseValidationTask', () => {
  const token = signLicense();
  const row = (overrides: Partial<InstanceLicenseOrm> = {}) =>
    ({
      id: 1,
      instanceId: 'instance-1',
      licenseToken: token,
      licenseFingerprint: 'fp',
      activatedAt: new Date('2026-01-01'),
      activatedByUserId: 'user-1',
      lastValidatedAt: null,
      ...overrides,
    }) as InstanceLicenseOrm;

  const setup = (stored: InstanceLicenseOrm | null) => {
    const service = {
      getRow: jest.fn().mockResolvedValue(stored),
      markValidated: jest.fn().mockResolvedValue(undefined),
      markValidationFailed: jest.fn().mockResolvedValue(undefined),
      markRevoked: jest.fn().mockResolvedValue(undefined),
      replaceToken: jest.fn().mockResolvedValue(undefined),
      saveActivation: jest.fn().mockResolvedValue(undefined),
    };
    const client = { call: jest.fn() };
    const emitAsync = jest.fn().mockResolvedValue([]);
    const task = new LicenseValidationTask(
      service as unknown as LicenseService,
      client as unknown as LicenseServerClient,
      { get: () => Buffer.alloc(32, 5).toString('base64') } as unknown as ConfigService,
      { emitAsync } as unknown as EventEmitter2
    );
    return { task, service, client, emitAsync };
  };

  beforeEach(() => trustTestKey());
  afterEach(untrustTestKey);

  it('does nothing without a stored license', async () => {
    const { task, client, emitAsync } = setup(row({ licenseToken: null }));
    expect(await task.run()).toBeNull();
    expect(client.call).not.toHaveBeenCalled();
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_CHANGED_EVENT);
  });

  it('records a successful validation', async () => {
    const { task, service, client, emitAsync } = setup(row());
    client.call.mockResolvedValue({ ok: true });

    expect(await task.run()).toBeNull();

    expect(client.call).toHaveBeenCalledWith(
      'validate',
      { licenseKey: token, instanceId: 'instance-1' },
      'lic-1'
    );
    expect(service.markValidated).toHaveBeenCalledWith(expect.any(Date));
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_CHANGED_EVENT);
  });

  it('swaps in a renewed token for the same license', async () => {
    const { task, service, client } = setup(row());
    const renewedToken = signLicense({ exp: Math.floor(Date.now() / 1000) + 86400 * 400 });
    client.call.mockResolvedValue({ ok: true, renewedToken });

    await task.run();

    const [stored] = service.replaceToken.mock.calls[0];
    expect(stored).not.toBe(renewedToken);
    expect(openLicenseToken(stored, Buffer.alloc(32, 5).toString('base64'))).toBe(renewedToken);
    expect(service.markValidated).toHaveBeenCalled();
  });

  it('ignores a renewed token for a different license', async () => {
    const { task, service, client } = setup(row());
    client.call.mockResolvedValue({ ok: true, renewedToken: signLicense({ lid: 'other' }) });
    await task.run();
    expect(service.replaceToken).not.toHaveBeenCalled();
  });

  it('activates a license seeded from the environment', async () => {
    const { task, service, client } = setup(row({ activatedAt: null }));
    client.call.mockResolvedValue({ ok: true });

    await task.run();

    expect(client.call.mock.calls[0][0]).toBe('activate');
    expect(service.saveActivation).toHaveBeenCalledWith(
      expect.objectContaining({ activatedAt: expect.any(Date), validatedAt: expect.any(Date) })
    );
    expect(service.markValidated).not.toHaveBeenCalled();
  });

  it('re-activates once when the server does not know the instance on validate', async () => {
    const { task, service, client } = setup(row());
    client.call
      .mockRejectedValueOnce(new LicenseServerError('unknown'))
      .mockResolvedValueOnce({ ok: true });

    expect(await task.run()).toBeNull();

    expect(client.call.mock.calls.map(([action]) => action)).toEqual(['validate', 'activate']);
    expect(service.saveActivation).toHaveBeenCalledWith(
      expect.objectContaining({ validatedAt: expect.any(Date) })
    );
    expect(service.markValidationFailed).not.toHaveBeenCalled();
  });

  it('does not loop when activation after "unknown" fails too', async () => {
    const { task, service, client } = setup(row());
    client.call.mockRejectedValue(new LicenseServerError('unknown'));

    expect(await task.run()).toBe('unknown');

    expect(client.call).toHaveBeenCalledTimes(2);
    expect(service.markValidationFailed).toHaveBeenCalledWith('unknown');
  });

  it('marks a revoked license', async () => {
    const { task, service, client } = setup(row());
    client.call.mockRejectedValue(new LicenseServerError('revoked'));

    expect(await task.run()).toBe('revoked');
    expect(service.markRevoked).toHaveBeenCalledWith(expect.any(Date));
    expect(service.markValidated).not.toHaveBeenCalled();
  });

  it('records an expired license without revoking it', async () => {
    const { task, service, client } = setup(row());
    client.call.mockRejectedValue(new LicenseServerError('expired'));

    expect(await task.run()).toBe('expired');
    expect(service.markValidationFailed).toHaveBeenCalledWith('expired');
    expect(service.markRevoked).not.toHaveBeenCalled();
  });

  it('only records the code on a network failure, leaving validation time alone', async () => {
    const { task, service, client, emitAsync } = setup(row());
    client.call.mockRejectedValue(new LicenseServerError('network'));

    expect(await task.run()).toBe('network');
    expect(service.markValidationFailed).toHaveBeenCalledWith('network');
    expect(service.markValidated).not.toHaveBeenCalled();
    expect(service.markRevoked).not.toHaveBeenCalled();
    expect(emitAsync).toHaveBeenCalled();
  });

  it('skips the server for a stored token that no longer verifies', async () => {
    untrustTestKey();
    const { task, service, client } = setup(row());
    expect(await task.run()).toBe('invalid');
    expect(client.call).not.toHaveBeenCalled();
    expect(service.markValidationFailed).toHaveBeenCalledWith('invalid');
  });

  describe('hourly recovery', () => {
    const expiredToken = () => signLicense({ iat: 1, exp: Math.floor(Date.now() / 1000) - 3600 });

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      jest.useRealTimers();
      resetEditionState();
    });

    const attempt = async (stored: InstanceLicenseOrm | null, times = 1) => {
      const { task } = setup(stored);
      const run = jest.spyOn(task, 'run').mockResolvedValue(null);
      for (let i = 0; i < times; i++) await task.handleHourlyRecovery();
      jest.advanceTimersByTime(10 * 60 * 1000);
      return run;
    };

    it('runs when the local token is expired', async () => {
      expect(await attempt(row({ licenseToken: expiredToken() }))).toHaveBeenCalledTimes(1);
    });

    it('runs when the edition is offline_expired', async () => {
      setEditionState({
        edition: 'community',
        state: 'offline_expired',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
      });
      expect(await attempt(row())).toHaveBeenCalledTimes(1);
    });

    it('does not run for an active license', async () => {
      expect(await attempt(row())).not.toHaveBeenCalled();
    });

    it('does not run for a revoked license', async () => {
      const revoked = row({ licenseToken: expiredToken(), revokedAt: new Date() });
      expect(await attempt(revoked)).not.toHaveBeenCalled();
    });

    it('does not run without a license', async () => {
      expect(await attempt(row({ licenseToken: null }))).not.toHaveBeenCalled();
    });

    it('does not stack a second attempt while one is pending', async () => {
      const run = await attempt(row({ licenseToken: expiredToken() }), 3);
      expect(run).toHaveBeenCalledTimes(1);
    });
  });

  it('derives a stable jitter from the instance id', () => {
    expect(licenseJitterMs('a')).toBe(licenseJitterMs('a'));
    expect(licenseJitterMs('a')).not.toBe(licenseJitterMs('b'));
    expect(licenseJitterMs('a')).toBeLessThan(3 * 60 * 60 * 1000);
  });
});
