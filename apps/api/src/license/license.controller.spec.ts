import {
  BadRequestException,
  ConflictException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstanceLicenseOrm, UserOrm } from '@statter/database';
import { VerificationCheck, VerificationType } from '../auth/constants/verification.constants';
import { LICENSE_VERIFICATION_REQUIRED_EVENT } from '../auth/events/license-verification-required.event';
import { VerificationCodeService } from '../auth/services/verification-code.service';
import { LICENSE_CHANGED_EVENT } from './events/license-changed.event';
import { LicenseServerClient, LicenseServerError } from './lib/license-server.client';
import { sealLicenseToken } from './lib/license-token-codec';
import { LicenseController } from './license.controller';
import { LicenseService } from './license.service';
import {
  signForgedLicense,
  signLicense,
  trustTestKey,
  untrustTestKey,
} from './testing/license-fixtures';
import { LicenseValidationTask } from './tasks/license-validation.task';

describe('LicenseController', () => {
  const user = { id: 'user-1', email: 'admin@example.com' } as UserOrm;
  const licenseKey = signLicense();
  const row = (overrides: Partial<InstanceLicenseOrm> = {}) =>
    ({
      id: 1,
      instanceId: 'instance-1',
      licenseToken: null,
      licenseFingerprint: null,
      lastValidatedAt: null,
      lastValidationError: null,
      ...overrides,
    }) as InstanceLicenseOrm;

  const setup = (stored = row()) => {
    const service = {
      ensureRow: jest.fn().mockResolvedValue(stored),
      saveActivation: jest.fn().mockResolvedValue(undefined),
      clear: jest.fn().mockResolvedValue(undefined),
    };
    const verification = { verify: jest.fn().mockResolvedValue(VerificationCheck.VERIFIED) };
    const client = { call: jest.fn().mockResolvedValue({ ok: true }) };
    const task = { run: jest.fn().mockResolvedValue(null) };
    const emitAsync = jest.fn().mockResolvedValue([]);
    const controller = new LicenseController(
      service as unknown as LicenseService,
      verification as unknown as VerificationCodeService,
      client as unknown as LicenseServerClient,
      task as unknown as LicenseValidationTask,
      { get: () => Buffer.alloc(32, 5).toString('base64') } as unknown as ConfigService,
      { emitAsync } as unknown as EventEmitter2
    );
    return { controller, service, verification, client, task, emitAsync };
  };

  const logged: string[] = [];
  beforeEach(() => {
    trustTestKey();
    logged.length = 0;
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
    }
  });
  afterEach(() => {
    untrustTestKey();
    jest.restoreAllMocks();
  });

  it('requests an OTP for the caller', async () => {
    const { controller, emitAsync } = setup();
    await controller.requestVerification(user);
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_VERIFICATION_REQUIRED_EVENT, {
      identifier: 'admin@example.com',
      type: VerificationType.LICENSE_CHANGE,
    });
  });

  it('activates a license and stores it', async () => {
    const { controller, service, client, emitAsync, verification } = setup();

    const status = await controller.activate(user, {
      licenseKey: ` ${licenseKey} `,
      code: '123456',
    });

    expect(verification.verify).toHaveBeenCalledWith(
      'admin@example.com',
      '123456',
      VerificationType.LICENSE_CHANGE
    );
    expect(client.call).toHaveBeenCalledWith(
      'activate',
      { licenseKey, instanceId: 'instance-1' },
      'lic-1'
    );
    expect(service.saveActivation).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', fingerprint: expect.any(String) })
    );
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_CHANGED_EVENT);
    expect(JSON.stringify(status)).not.toContain(licenseKey);
    expect(logged.join('\n')).not.toContain(licenseKey);
  });

  it('rejects an invalid OTP before touching anything else', async () => {
    const { controller, verification, client, service } = setup();
    verification.verify.mockResolvedValue(VerificationCheck.OTP_INVALID);

    await expect(controller.activate(user, { licenseKey, code: '000000' })).rejects.toThrow(
      UnauthorizedException
    );
    expect(client.call).not.toHaveBeenCalled();
    expect(service.saveActivation).not.toHaveBeenCalled();
  });

  it('rejects a bad signature without calling the license server', async () => {
    const { controller, client, service } = setup();

    await expect(
      controller.activate(user, { licenseKey: signForgedLicense(), code: '123456' })
    ).rejects.toThrow(BadRequestException);
    await expect(
      controller.activate(user, { licenseKey: 'garbage', code: '123456' })
    ).rejects.toThrow(BadRequestException);
    expect(client.call).not.toHaveBeenCalled();
    expect(service.saveActivation).not.toHaveBeenCalled();
  });

  it('rejects an expired license locally', async () => {
    const { controller, client } = setup();
    const expired = signLicense({
      iat: Math.floor(Date.now() / 1000) - 200,
      exp: Math.floor(Date.now() / 1000) - 100,
    });
    await expect(
      controller.activate(user, { licenseKey: expired, code: '123456' })
    ).rejects.toThrow(BadRequestException);
    expect(client.call).not.toHaveBeenCalled();
  });

  it('answers 409 when the activation limit is reached', async () => {
    const { controller, client, service } = setup();
    client.call.mockRejectedValue(new LicenseServerError('activation_limit_reached'));

    await expect(controller.activate(user, { licenseKey, code: '123456' })).rejects.toThrow(
      ConflictException
    );
    expect(service.saveActivation).not.toHaveBeenCalled();
  });

  it('answers 503 when the license server is unreachable, without leaking the key', async () => {
    const { controller, client } = setup();
    client.call.mockRejectedValue(new LicenseServerError('network'));

    const error = await controller
      .activate(user, { licenseKey, code: '123456' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(JSON.stringify((error as Error).message)).not.toContain(licenseKey);
    expect(logged.join('\n')).not.toContain(licenseKey);
  });

  it('exposes the fingerprint but never the stored token', async () => {
    const { controller } = setup(
      row({ licenseToken: licenseKey, licenseFingerprint: 'abcd1234abcd1234' })
    );
    const status = await controller.getStatus();
    expect(status.fingerprint).toBe('abcd1234abcd1234');
    expect(JSON.stringify(status)).not.toContain(licenseKey);
    expect(Object.keys(status)).not.toContain('licenseToken');
  });

  it('forces a validation', async () => {
    const { controller, task } = setup();
    await controller.validate();
    expect(task.run).toHaveBeenCalled();
  });

  it('deactivates even when the license server fails', async () => {
    const { controller, client, service, emitAsync } = setup(
      row({ licenseToken: licenseKey, licenseFingerprint: 'fp' })
    );
    client.call.mockRejectedValue(new LicenseServerError('network'));

    await controller.deactivate(user, { code: '123456' });

    expect(client.call).toHaveBeenCalledWith(
      'deactivate',
      { licenseKey, instanceId: 'instance-1' },
      'lic-1'
    );
    expect(service.clear).toHaveBeenCalled();
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_CHANGED_EVENT);
    expect(logged.join('\n')).not.toContain(licenseKey);
  });

  it('frees the previous activation before activating a replacement', async () => {
    const previous = signLicense({ lid: 'lic-old' });
    const sealed = sealLicenseToken(previous, Buffer.alloc(32, 5).toString('base64'));
    const { controller, client, service } = setup(
      row({ licenseToken: sealed, licenseFingerprint: 'fp' })
    );

    await controller.activate(user, { licenseKey, code: '123456' });

    expect(client.call.mock.calls.map(([action]) => action)).toEqual(['deactivate', 'activate']);
    expect(client.call.mock.calls[0][1]).toEqual({ licenseKey: previous, instanceId: 'instance-1' });
    expect(service.saveActivation).toHaveBeenCalled();
  });

  it('still activates when freeing the previous activation fails', async () => {
    const previous = signLicense({ lid: 'lic-old' });
    const sealed = sealLicenseToken(previous, Buffer.alloc(32, 5).toString('base64'));
    const { controller, client, service } = setup(row({ licenseToken: sealed }));
    client.call
      .mockRejectedValueOnce(new LicenseServerError('network'))
      .mockResolvedValueOnce({ ok: true });

    await controller.activate(user, { licenseKey, code: '123456' });

    expect(service.saveActivation).toHaveBeenCalled();
  });

  it('requires an OTP to deactivate', async () => {
    const { controller, verification, service } = setup(row({ licenseToken: licenseKey }));
    verification.verify.mockResolvedValue(VerificationCheck.OTP_NOT_FOUND);
    await expect(controller.deactivate(user, { code: '000000' })).rejects.toThrow(
      UnauthorizedException
    );
    expect(service.clear).not.toHaveBeenCalled();
  });
});
