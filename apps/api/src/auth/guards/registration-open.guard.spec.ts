import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { resetDeploymentModeForTests } from '@statter/utils';
import { fakeSettingsProvider } from '../../core/modules/instance-settings/testing/fake-settings';
import { InvitationsService } from '../../invitations/invitations.service';
import { UsersService } from '../../users/users.service';
import { RegistrationOpenGuard } from './registration-open.guard';

const context = (email: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ body: { email } }) }),
  }) as unknown as ExecutionContext;

const build = (opts: { openByConfig?: boolean; users?: number; invite?: boolean }) => {
  const countAll = jest.fn().mockResolvedValue(opts.users ?? 0);
  const existsPendingByEmail = jest.fn().mockResolvedValue(opts.invite ?? false);
  const guard = new RegistrationOpenGuard(
    fakeSettingsProvider({ registrationOpen: opts.openByConfig ?? false }).provider,
    { countAll } as unknown as UsersService,
    { existsPendingByEmail } as unknown as InvitationsService
  );
  return { guard, countAll, existsPendingByEmail };
};

describe('RegistrationOpenGuard', () => {
  const original = process.env['DEPLOYMENT_MODE'];
  const setMode = (mode: string) => {
    process.env['DEPLOYMENT_MODE'] = mode;
    resetDeploymentModeForTests();
  };

  afterEach(() => {
    if (original === undefined) delete process.env['DEPLOYMENT_MODE'];
    else process.env['DEPLOYMENT_MODE'] = original;
    resetDeploymentModeForTests();
  });

  it('is always open in cloud without touching the database', async () => {
    setMode('cloud');
    const { guard, countAll } = build({ users: 5 });
    await expect(guard.canActivate(context('a@example.com'))).resolves.toBe(true);
    expect(countAll).not.toHaveBeenCalled();
  });

  it('is open when the operator enabled registration', async () => {
    setMode('self-hosted');
    const { guard } = build({ openByConfig: true, users: 5 });
    await expect(guard.canActivate(context('a@example.com'))).resolves.toBe(true);
  });

  it('lets the first user in', async () => {
    setMode('self-hosted');
    const { guard } = build({ users: 0 });
    await expect(guard.canActivate(context('a@example.com'))).resolves.toBe(true);
  });

  it('lets an invited email in', async () => {
    setMode('self-hosted');
    const { guard, existsPendingByEmail } = build({ users: 2, invite: true });
    await expect(guard.canActivate(context('a@example.com'))).resolves.toBe(true);
    expect(existsPendingByEmail).toHaveBeenCalledWith('a@example.com', expect.any(Date));
  });

  it('rejects everyone else', async () => {
    setMode('self-hosted');
    const { guard } = build({ users: 2, invite: false });
    await expect(guard.canActivate(context('a@example.com'))).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(context(undefined))).rejects.toThrow('Registration is closed');
  });
});
