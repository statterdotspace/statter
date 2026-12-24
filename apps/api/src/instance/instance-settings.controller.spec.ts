import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EnumUserRole, type InstanceSettingsOrm, type UserOrm } from '@statter/database';
import { parseKeyring } from '@statter/utils';
import * as bcrypt from 'bcrypt';
import { ROLES_METADATA_KEY } from '../auth/constants/metadata.constants';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SelfHostedOnlyGuard } from '../core/guards/self-hosted-only.guard';
import { useDeploymentMode } from '../core/lib/test-mode';
import { INSTANCE_SETTINGS_CHANGED_EVENT } from '../core/modules/instance-settings/events/instance-settings-changed.event';
import type { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import type { InstanceSettingsService } from '../core/modules/instance-settings/instance-settings.service';
import { sealSetting } from '../core/modules/instance-settings/lib/settings-secrets';
import { snapshotFromRow } from '../core/modules/instance-settings/lib/settings-snapshot';
import {
  INSTANCE_SETTINGS_READ_THROTTLE,
  INSTANCE_SETTINGS_THROTTLE,
  MAIL_TEST_THROTTLE,
} from '../core/modules/throttler/throttler.constants';
import type { UsersService } from '../users/users.service';
import { UpdateMailSettingsDto } from './dto/request/update-mail-settings.dto';
import { UpdateOAuthSettingsDto } from './dto/request/update-oauth-settings.dto';
import { InstanceSettingsController } from './instance-settings.controller';
import { OAuthProviderPipe } from './pipes/oauth-provider.pipe';
import { sendTestMail } from './lib/send-test-mail';

jest.mock('./lib/send-test-mail');

const KEYS = `k1:${Buffer.alloc(32, 3).toString('base64')}`;
const RING = parseKeyring(KEYS);
const PASSWORD = 'correct-horse-battery';
const SECRETS = ['SMTP_PW_SECRET', 're_RESEND_SECRET', 'GOOGLE_SECRET_VALUE', 'NEW_SECRET_VALUE'];

const admin = { id: 'admin-1', email: 'admin@example.com', role: EnumUserRole.ADMIN } as UserOrm;

const baseRow = (): InstanceSettingsOrm =>
  ({
    id: 1,
    registrationOpen: false,
    mailDriver: 'smtp',
    mailFromEmail: 'ops@example.com',
    mailSmtpHost: 'smtp.example.com',
    mailSmtpPort: 587,
    mailSmtpSecure: false,
    mailSmtpRequireTls: true,
    mailSmtpUser: 'mailer',
    mailSmtpPasswordEnc: sealSetting('SMTP_PW_SECRET', RING),
    mailResendApiKeyEnc: sealSetting('re_RESEND_SECRET', RING),
    oauthGoogleEnabled: true,
    oauthGoogleClientId: 'g-id',
    oauthGoogleClientSecretEnc: sealSetting('GOOGLE_SECRET_VALUE', RING),
    oauthGoogleRedirectUri: null,
    oauthGithubEnabled: false,
    oauthGithubClientId: null,
    oauthGithubClientSecretEnc: null,
    oauthGithubRedirectUri: null,
    updatedByUserId: null,
    updatedAt: new Date('2030-01-01T00:00:00Z'),
  }) as InstanceSettingsOrm;

const setup = (opts: { passwordHash?: string | null; row?: InstanceSettingsOrm } = {}) => {
  let row = opts.row ?? baseRow();
  const settingsService = {
    ensureRow: jest.fn(async () => row),
    update: jest.fn(async (patch: object) => {
      row = { ...row, ...patch, updatedAt: new Date('2030-02-02T00:00:00Z') };
    }),
  };
  const provider = {
    refresh: jest.fn().mockResolvedValue(undefined),
    snapshot: jest.fn(() => snapshotFromRow(row, RING)),
  };
  const findAuthByEmail = jest.fn(async () => ({
    id: admin.id,
    passwordHash: opts.passwordHash === undefined ? null : opts.passwordHash,
  }));
  const emitAsync = jest.fn().mockResolvedValue([]);
  const values: Record<string, string> = {
    'app.frontendUrl': 'https://statter.example.com',
    'integrations.secretsKeys': KEYS,
  };
  const controller = new InstanceSettingsController(
    settingsService as unknown as InstanceSettingsService,
    provider as unknown as InstanceSettingsProvider,
    { findAuthByEmail } as unknown as UsersService,
    { get: (key: string) => values[key], getOrThrow: (key: string) => values[key] } as unknown as ConfigService,
    { emitAsync } as unknown as EventEmitter2
  );
  jest.spyOn(controller['logger'], 'log').mockImplementation(() => undefined);
  return { controller, settingsService, provider, emitAsync, findAuthByEmail, row: () => row };
};

const body = <T extends object>(cls: new () => T, values: object) => Object.assign(new cls(), values);
const mail = (values: object) => body(UpdateMailSettingsDto, values);
const oauth = (values: object) => body(UpdateOAuthSettingsDto, values);
const sendTest = sendTestMail as jest.Mock;

describe('InstanceSettingsController', () => {
  beforeEach(() => sendTest.mockReset().mockResolvedValue(null));

  describe('access', () => {
    const mode = useDeploymentMode();
    afterEach(mode.restore);

    it('is guarded by self-hosted-only and by the admin role', () => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, InstanceSettingsController) as unknown[];
      expect(guards).toEqual(expect.arrayContaining([RolesGuard, SelfHostedOnlyGuard]));
      // The self-hosted guard runs first, so the cloud answers 404 before any authentication.
      expect(guards.indexOf(SelfHostedOnlyGuard)).toBeLessThan(guards.indexOf(RolesGuard));
      expect(Reflect.getMetadata(ROLES_METADATA_KEY, InstanceSettingsController)).toEqual([
        EnumUserRole.ADMIN,
      ]);
    });

    it('answers 404 on the cloud', () => {
      mode.set('cloud');
      expect(() => new SelfHostedOnlyGuard().canActivate()).toThrow(NotFoundException);
    });

    it('answers 403 to a signed-in non-admin', () => {
      const context = {
        getHandler: () => InstanceSettingsController.prototype.getSettings,
        getClass: () => InstanceSettingsController,
        switchToHttp: () => ({ getRequest: () => ({ user: { role: EnumUserRole.USER } }) }),
      } as unknown as ExecutionContext;
      expect(() => new RolesGuard(new Reflector()).canActivate(context)).toThrow(ForbiddenException);
    });

    it('throttles per user: writes 10/min, reads 60/min, test mail 3/min', () => {
      const limit = (handler: keyof InstanceSettingsController) =>
        Reflect.getMetadata('THROTTLER:LIMITdefault', InstanceSettingsController.prototype[handler]);
      expect(limit('updateMail')).toBe(INSTANCE_SETTINGS_THROTTLE.default.limit);
      expect(limit('updateOAuth')).toBe(INSTANCE_SETTINGS_THROTTLE.default.limit);
      expect(limit('updateRegistration')).toBe(INSTANCE_SETTINGS_THROTTLE.default.limit);
      expect(limit('getSettings')).toBe(INSTANCE_SETTINGS_READ_THROTTLE.default.limit);
      expect(limit('testMail')).toBe(MAIL_TEST_THROTTLE.default.limit);
      expect([INSTANCE_SETTINGS_THROTTLE, INSTANCE_SETTINGS_READ_THROTTLE, MAIL_TEST_THROTTLE].map((t) => t.default.limit)).toEqual([10, 60, 3]);
    });
  });

  describe('provider route parameter', () => {
    it('accepts google and github only; anything else is a 404', () => {
      const pipe = new OAuthProviderPipe();
      expect(pipe.transform('google')).toBe('google');
      expect(pipe.transform('github')).toBe('github');
      for (const unknown of ['gitlab', 'GOOGLE', '__proto__', '']) {
        expect(() => pipe.transform(unknown)).toThrow(NotFoundException);
      }
    });
  });

  describe('GET', () => {
    it('returns state and public values, and never a secret', async () => {
      const { controller } = setup();
      const response = await controller.getSettings();
      const json = JSON.stringify(response);

      for (const secret of SECRETS) expect(json).not.toContain(secret);
      expect(response.mail.secretState).toEqual({ smtpPassword: 'set', resendApiKey: 'set' });
      expect(response.mail.smtp).toEqual({
        host: 'smtp.example.com',
        port: 587,
        secure: false,
        requireTls: true,
        user: 'mailer',
      });
      expect(response.oauth.google).toMatchObject({
        enabled: true,
        clientId: 'g-id',
        callbackUrl: 'https://statter.example.com/api/auth/google/callback',
        secretState: { clientSecret: 'set' },
      });
      expect(response.updatedAt).toEqual(new Date('2030-01-01T00:00:00Z'));
      expect(Object.keys(response.mail.smtp)).not.toContain('password');
    });
  });

  describe('PATCH mail', () => {
    it('tests with the merged settings, saves, applies and announces', async () => {
      const { controller, settingsService, provider, emitAsync } = setup();

      const result = await controller.updateMail(admin, mail({ smtp: { port: 2525 } }));

      expect(sendTest).toHaveBeenCalledWith(
        expect.objectContaining({ smtp: expect.objectContaining({ port: 2525, password: 'SMTP_PW_SECRET' }) }),
        'admin@example.com'
      );
      expect(settingsService.update).toHaveBeenCalledWith({ mailSmtpPort: 2525 }, 'admin-1');
      expect(provider.refresh).toHaveBeenCalled();
      expect(emitAsync).toHaveBeenCalledWith(
        INSTANCE_SETTINGS_CHANGED_EVENT,
        expect.objectContaining({ fingerprint: expect.any(String) })
      );
      expect(result.test).toEqual({ status: 'sent', code: null });
      expect(result.settings.mail.smtp.port).toBe(2525);
      for (const secret of SECRETS) expect(JSON.stringify(result)).not.toContain(secret);
    });

    it('saves nothing and answers 422 with a code when the test fails', async () => {
      const { controller, settingsService, emitAsync } = setup();
      sendTest.mockResolvedValue('EAUTH');

      await expect(controller.updateMail(admin, mail({ smtp: { port: 25 } }))).rejects.toMatchObject({
        status: 422,
        response: { code: 'EAUTH' },
      });
      expect(settingsService.update).not.toHaveBeenCalled();
      expect(emitAsync).not.toHaveBeenCalled();
    });

    it('force saves despite a failed test and reports the code', async () => {
      const { controller, settingsService } = setup();
      sendTest.mockResolvedValue('ECONNREFUSED');

      const result = await controller.updateMail(admin, mail({ smtp: { port: 25 }, force: true }));

      expect(settingsService.update).toHaveBeenCalledTimes(1);
      expect(result.test).toEqual({ status: 'failed', code: 'ECONNREFUSED' });
    });

    it('force does not override the SMTP host guard', async () => {
      const { controller, settingsService } = setup();
      sendTest.mockResolvedValue('EHOSTBLOCKED');

      await expect(
        controller.updateMail(admin, mail({ smtp: { port: 25 }, force: true }))
      ).rejects.toMatchObject({ status: 422, response: { code: 'EHOSTBLOCKED' } });
      expect(settingsService.update).not.toHaveBeenCalled();
    });

    it('skips the test for the log driver, so mail can always be switched off', async () => {
      const { controller, settingsService } = setup();

      const result = await controller.updateMail(admin, mail({ driver: 'log' }));

      expect(sendTest).not.toHaveBeenCalled();
      expect(settingsService.update).toHaveBeenCalledWith({ mailDriver: 'log' }, 'admin-1');
      expect(result.test).toEqual({ status: 'skipped', code: null });
    });

    it('rejects incomplete settings with 400 before any test', async () => {
      const { controller, settingsService } = setup();

      await expect(
        controller.updateMail(admin, mail({ driver: 'resend', resendApiKey: null }))
      ).rejects.toMatchObject({ status: 400 });
      expect(sendTest).not.toHaveBeenCalled();
      expect(settingsService.update).not.toHaveBeenCalled();
    });

    it('writes only the changed secret columns, sealed', async () => {
      const { controller, settingsService } = setup();

      await controller.updateMail(admin, mail({ smtp: { password: 'NEW_SECRET_VALUE' } }));

      const [patch] = settingsService.update.mock.calls[0] as [Record<string, unknown>];
      expect(Object.keys(patch)).toEqual(['mailSmtpPasswordEnc']);
      expect(patch['mailSmtpPasswordEnc']).not.toContain('NEW_SECRET_VALUE');
    });

    it('does not log a value', async () => {
      const { controller } = setup();
      await controller.updateMail(admin, mail({ smtp: { port: 2525 } }));
      const logged = (controller['logger'].log as jest.Mock).mock.calls.flat().join(' ');
      expect(logged).toBe('instance settings changed: mail, user admin-1');
    });
  });

  describe('currentPassword', () => {
    const hash = bcrypt.hashSync(PASSWORD, 4);

    it('is required for a sensitive change by an admin who has a password', async () => {
      const { controller, settingsService } = setup({ passwordHash: hash });

      for (const dto of [
        mail({ smtp: { host: 'other.example.com' } }),
        mail({ smtp: { password: 'x' } }),
        mail({ resendApiKey: 'k' }),
      ]) {
        await expect(controller.updateMail(admin, dto)).rejects.toThrow(ForbiddenException);
      }
      await expect(
        controller.updateOAuth('google', admin, oauth({ clientSecret: 'x' }))
      ).rejects.toThrow(ForbiddenException);
      expect(settingsService.update).not.toHaveBeenCalled();
      expect(sendTest).not.toHaveBeenCalled();
    });

    it('answers a wrong password with a neutral 403', async () => {
      const { controller } = setup({ passwordHash: hash });
      await expect(
        controller.updateMail(admin, mail({ smtp: { password: 'x' }, currentPassword: 'wrong' }))
      ).rejects.toMatchObject({ status: 403, message: 'Password confirmation failed' });
    });

    it('lets the change through with the right password', async () => {
      const { controller, settingsService } = setup({ passwordHash: hash });
      await controller.updateMail(
        admin,
        mail({ smtp: { password: 'NEW_SECRET_VALUE' }, currentPassword: PASSWORD })
      );
      expect(settingsService.update).toHaveBeenCalledTimes(1);
    });

    it('is not asked for non-sensitive changes', async () => {
      const { controller, findAuthByEmail } = setup({ passwordHash: hash });
      await controller.updateMail(admin, mail({ smtp: { port: 25 } }));
      await controller.updateOAuth('google', admin, oauth({ enabled: false }));
      await controller.updateRegistration(admin, { registrationOpen: true });
      expect(findAuthByEmail).not.toHaveBeenCalled();
    });

    it('is not asked of an account without a password (OAuth sign-in)', async () => {
      const { controller, settingsService } = setup({ passwordHash: null });
      await controller.updateMail(admin, mail({ smtp: { password: 'NEW_SECRET_VALUE' } }));
      expect(settingsService.update).toHaveBeenCalledTimes(1);
    });

    it('fails closed when the account lookup does not land on the caller', async () => {
      const { controller, findAuthByEmail } = setup({ passwordHash: null });
      findAuthByEmail.mockResolvedValueOnce({ id: 'someone-else', passwordHash: null });
      await expect(
        controller.updateMail(admin, mail({ smtp: { password: 'x' } }))
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('POST mail/test', () => {
    it('mails the calling admin only and reports success', async () => {
      const { controller } = setup();
      await expect(controller.testMail(admin)).resolves.toEqual({ success: true });
      expect(sendTest).toHaveBeenCalledWith(expect.anything(), 'admin@example.com');
    });

    it('answers 422 NOT_CONFIGURED without sending when mail is off', async () => {
      const { controller } = setup({ row: { ...baseRow(), mailDriver: 'log' } });
      await expect(controller.testMail(admin)).rejects.toMatchObject({
        status: 422,
        response: { code: 'NOT_CONFIGURED' },
      });
      expect(sendTest).not.toHaveBeenCalled();
    });

    it('answers 422 with the code only when the send fails', async () => {
      const { controller } = setup();
      sendTest.mockResolvedValue('ETIMEDOUT');
      const error = await controller.testMail(admin).catch((caught: unknown) => caught);
      expect(error).toMatchObject({
        status: 422,
        response: { code: 'ETIMEDOUT', message: 'The test email could not be sent' },
      });
      expect(JSON.stringify((error as { response: unknown }).response)).not.toMatch(/smtp\.example|mailer|SECRET/);
    });
  });

  describe('PATCH oauth/:provider', () => {
    it('refuses to enable a provider without credentials', async () => {
      const { controller, settingsService } = setup();
      await expect(controller.updateOAuth('github', admin, oauth({ enabled: true }))).rejects.toMatchObject({
        status: 400,
      });
      expect(settingsService.update).not.toHaveBeenCalled();
    });

    it('enables a provider with id and secret, and announces it', async () => {
      const { controller, settingsService, emitAsync } = setup();
      const result = await controller.updateOAuth(
        'github',
        admin,
        oauth({ enabled: true, clientId: 'gh-id', clientSecret: 'NEW_SECRET_VALUE' })
      );
      const [patch] = settingsService.update.mock.calls[0] as [Record<string, unknown>];
      expect(Object.keys(patch).sort()).toEqual([
        'oauthGithubClientId',
        'oauthGithubClientSecretEnc',
        'oauthGithubEnabled',
      ]);
      expect(result.oauth.github).toMatchObject({ enabled: true, clientId: 'gh-id', secretState: { clientSecret: 'set' } });
      expect(JSON.stringify(result)).not.toContain('NEW_SECRET_VALUE');
      expect(emitAsync).toHaveBeenCalledWith(INSTANCE_SETTINGS_CHANGED_EVENT, expect.anything());
    });

    it('clears a secret with null, and then cannot stay enabled', async () => {
      const { controller } = setup();
      await expect(
        controller.updateOAuth('google', admin, oauth({ clientSecret: null }))
      ).rejects.toMatchObject({ status: 400 });
      const result = await controller.updateOAuth(
        'google',
        admin,
        oauth({ clientSecret: null, enabled: false })
      );
      expect(result.oauth.google.secretState.clientSecret).toBe('unset');
    });
  });

  describe('PATCH registration', () => {
    it('stores the flag and records who changed it', async () => {
      const { controller, settingsService } = setup();
      const result = await controller.updateRegistration(admin, { registrationOpen: true });
      expect(settingsService.update).toHaveBeenCalledWith({ registrationOpen: true }, 'admin-1');
      expect(result.registrationOpen).toBe(true);
    });
  });
});
