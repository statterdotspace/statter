import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EnumUserRole, UserOrm } from '@statter/database';
import { resetDeploymentModeForTests } from '@statter/utils';
import { fakeSettingsProvider } from '../core/modules/instance-settings/testing/fake-settings';
import { InvitationsService } from '../invitations/invitations.service';
import { UsersService } from '../users/users.service';
import { WorkspaceService } from '../workspace/workspace.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { VerificationCheck } from './constants/verification.constants';
import { VerificationCodeService } from './services/verification-code.service';

const setup = (
  opts: {
    pending?: Partial<UserOrm> | null;
    verified?: number;
    first?: boolean;
    mail?: boolean;
  } = {}
) => {
  const usersService = {
    findByEmail: jest.fn().mockResolvedValue(opts.pending ?? null),
    create: jest.fn().mockResolvedValue({ id: 'new' }),
    update: jest.fn().mockImplementation(async (id: string, p: object) => ({ id, ...p })),
    createAsFirstAdmin: jest.fn().mockResolvedValue({
      user: { id: 'u1', role: EnumUserRole.ADMIN, verifiedAt: new Date() },
      isFirst: opts.first ?? false,
    }),
    upsert: jest.fn().mockResolvedValue({ id: 'u1', role: EnumUserRole.USER }),
    upsertAsFirstAdmin: jest.fn().mockResolvedValue({ id: 'u1', role: EnumUserRole.ADMIN }),
    countAll: jest.fn().mockResolvedValue(opts.verified ?? 0),
  };
  const verification = { verify: jest.fn().mockResolvedValue(VerificationCheck.VERIFIED) };
  const emitAsync = jest.fn().mockResolvedValue([]);
  const response = { redirect: jest.fn(), cookie: jest.fn(), clearCookie: jest.fn() };
  const controller = new AuthController(
    {
      issueTokens: jest.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' }),
    } as unknown as AuthService,
    usersService as unknown as UsersService,
    { findFirstByUserId: jest.fn().mockResolvedValue(null) } as unknown as WorkspaceService,
    { existsPendingByEmail: jest.fn().mockResolvedValue(false) } as unknown as InvitationsService,
    verification as unknown as VerificationCodeService,
    { getOrThrow: () => 'http://localhost:3000' } as unknown as ConfigService,
    fakeSettingsProvider({
      mail: opts.mail ? { driver: 'smtp', smtp: { host: 'smtp.x' } } : { driver: 'log' },
    }).provider,
    { emitAsync } as unknown as EventEmitter2
  );
  return { controller, usersService, verification, emitAsync, response };
};

const dto = { email: 'a@example.com', password: 'a-long-password', firstName: 'A', lastName: 'B' };

describe('AuthController (self-hosted first administrator)', () => {
  const original = process.env['DEPLOYMENT_MODE'];
  const setMode = (mode: string) => {
    process.env['DEPLOYMENT_MODE'] = mode;
    resetDeploymentModeForTests();
  };
  beforeEach(() => setMode('self-hosted'));
  afterEach(() => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  it('signs the first user in at once: administrator, verified, no code challenge', async () => {
    const { controller, usersService, emitAsync, response } = setup({ first: true });
    const result = await controller.register(response as never, dto);
    expect(usersService.createAsFirstAdmin).toHaveBeenCalled();
    expect(result).toMatchObject({ status: 'authenticated' });
    expect(response.cookie).toHaveBeenCalled();
    expect(emitAsync).not.toHaveBeenCalled();
  });

  it('asks a later user for an email code', async () => {
    const { controller, emitAsync, response } = setup({ first: false });
    const result = await controller.register(response as never, dto);
    expect(result).toMatchObject({ status: 'otp_required', identifier: dto.email });
    expect(response.cookie).not.toHaveBeenCalled();
    expect(emitAsync).toHaveBeenCalled();
  });

  it('replaces a pending sign-up instead of leaving it to the first typist', async () => {
    const { controller, usersService, response } = setup({
      pending: { id: 'p1', verifiedAt: null },
    });
    await controller.register(response as never, dto);
    expect(usersService.create).not.toHaveBeenCalled();
    expect(usersService.update).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ passwordHash: expect.any(String), verifiedAt: null })
    );
  });

  it('verifies the email on a correct code without promoting anyone', async () => {
    const { controller, usersService, response } = setup();
    await controller.verifyRegister(response as never, { email: dto.email, code: '123456' }, {
      id: 'u1',
      verifiedAt: null,
    } as UserOrm);
    expect(usersService.update).toHaveBeenCalledWith('u1', { verifiedAt: expect.any(Date) });
    expect(usersService.createAsFirstAdmin).not.toHaveBeenCalled();
  });

  it('does not verify on a wrong code', async () => {
    const { controller, usersService, verification, response } = setup();
    verification.verify.mockResolvedValue(VerificationCheck.OTP_INVALID);
    await expect(
      controller.verifyRegister(response as never, { email: dto.email, code: '000000' }, {
        id: 'u1',
      } as UserOrm)
    ).rejects.toThrow();
    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('cloud register keeps the plain create and the code challenge', async () => {
    setMode('cloud');
    const { controller, usersService, emitAsync, response } = setup();
    const result = await controller.register(response as never, dto);
    expect(usersService.create).toHaveBeenCalled();
    expect(usersService.createAsFirstAdmin).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: 'otp_required' });
    expect(emitAsync).toHaveBeenCalled();
  });

  describe('login two-factor', () => {
    const twoFactorUser = { id: 'u1', email: dto.email, isTwoFactorEnabled: true } as UserOrm;
    const body = { email: dto.email, password: 'x' } as never;

    it('asks for the code when mail is configured', async () => {
      const { controller, response } = setup({ mail: true });
      const result = await controller.login(response as never, twoFactorUser, body);
      expect(result).toMatchObject({ status: 'otp_required' });
    });

    it('signs in with the password alone on self-hosted without mail', async () => {
      const { controller, emitAsync, response } = setup({ mail: false });
      const result = await controller.login(response as never, twoFactorUser, body);
      expect(result).toMatchObject({ status: 'authenticated' });
      expect(emitAsync).not.toHaveBeenCalled();
    });

    it('cloud always keeps two-factor', async () => {
      setMode('cloud');
      const { controller, response } = setup({ mail: false });
      const result = await controller.login(response as never, twoFactorUser, body);
      expect(result).toMatchObject({ status: 'otp_required' });
    });
  });

  describe('OAuth callback', () => {
    const profile = {
      email: 'a@example.com',
      avatarUrl: null,
      username: 'a',
      firstName: 'A',
      lastName: null,
      provider: 'GITHUB',
    };
    const errorRedirect = (response: { redirect: jest.Mock }) =>
      String(response.redirect.mock.calls[0][0]);

    it('rejects a profile without an email', async () => {
      const { controller, usersService, response } = setup();
      await controller.githubCallback(response as never, { ...profile, email: '' } as never);
      expect(errorRedirect(response)).toContain('error=oauth');
      expect(usersService.upsertAsFirstAdmin).not.toHaveBeenCalled();
    });

    it('lets the first OAuth user on an empty instance in', async () => {
      const { controller, usersService, response } = setup({ verified: 0 });
      await controller.githubCallback(response as never, profile as never);
      expect(usersService.countAll).toHaveBeenCalled();
      expect(usersService.upsertAsFirstAdmin).toHaveBeenCalled();
    });

    it('stays closed when a confirmed user exists and the email is unknown', async () => {
      const { controller, usersService, response } = setup({ verified: 1 });
      await controller.githubCallback(response as never, profile as never);
      expect(errorRedirect(response)).toContain('error=oauth');
      expect(usersService.upsertAsFirstAdmin).not.toHaveBeenCalled();
    });

    it('lets a confirmed existing user sign in even when closed', async () => {
      const { controller, usersService, response } = setup({
        verified: 3,
        pending: { id: 'u1', verifiedAt: new Date() },
      });
      await controller.githubCallback(response as never, profile as never);
      expect(usersService.upsertAsFirstAdmin).toHaveBeenCalled();
    });

    it('treats an unconfirmed existing account like a new sign-up under the policy', async () => {
      const { controller, usersService, response } = setup({
        verified: 3,
        pending: { id: 'u1', verifiedAt: null },
      });
      await controller.githubCallback(response as never, profile as never);
      expect(usersService.upsertAsFirstAdmin).not.toHaveBeenCalled();
    });
  });
});
