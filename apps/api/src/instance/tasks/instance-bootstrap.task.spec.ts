import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnumUserRole } from '@statter/database';
import { resetDeploymentModeForTests } from '@statter/utils';
import { UsersService } from '../../users/users.service';
import { InstanceBootstrapTask } from './instance-bootstrap.task';

const build = (
  config: Record<string, string>,
  users = 0,
  existing: { id: string; verifiedAt: Date | null } | null = null
) => {
  const create = jest.fn().mockResolvedValue({});
  const update = jest.fn().mockResolvedValue({});
  const usersService = {
    countAll: jest.fn().mockResolvedValue(users),
    findByEmail: jest.fn().mockResolvedValue(existing),
    create,
    update,
  } as unknown as UsersService;
  const configService = { get: (key: string) => config[key] } as unknown as ConfigService;
  return { task: new InstanceBootstrapTask(configService, usersService), create, update };
};

const creds = {
  'deployment.bootstrapAdminEmail': 'admin@example.com',
  'deployment.bootstrapAdminPassword': 'a-long-enough-password',
};

describe('InstanceBootstrapTask', () => {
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

  it('does nothing in cloud', async () => {
    setMode('cloud');
    const { task, create } = build(creds);
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a verified administrator on an empty self-hosted database', async () => {
    setMode('self-hosted');
    const { task, create } = build(creds);
    await task.onApplicationBootstrap();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'admin@example.com',
        role: EnumUserRole.ADMIN,
        verifiedAt: expect.any(Date),
        passwordHash: expect.not.stringContaining('a-long-enough-password'),
      })
    );
  });

  it('is idempotent once a user exists', async () => {
    setMode('self-hosted');
    const { task, create } = build(creds, 1);
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
  });

  it('skips and warns when the credentials are incomplete and no user exists', async () => {
    setMode('self-hosted');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const { task, create } = build({ 'deployment.bootstrapAdminEmail': 'admin@example.com' });
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('must both be set'));
    warn.mockRestore();
  });

  it('stays quiet about a lone email once a user exists', async () => {
    setMode('self-hosted');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const { task, create } = build({ 'deployment.bootstrapAdminEmail': 'admin@example.com' }, 1);
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('rejects a short password without echoing it', async () => {
    setMode('self-hosted');
    const { task } = build({ ...creds, 'deployment.bootstrapAdminPassword': 'short' });
    await expect(task.onApplicationBootstrap()).rejects.toThrow(/at least 12 characters/);
  });

  it('rejects a placeholder password', async () => {
    setMode('self-hosted');
    const { task } = build({
      ...creds,
      'deployment.bootstrapAdminPassword': 'please-change-me-now',
    });
    await expect(task.onApplicationBootstrap()).rejects.toThrow(/placeholder/);
  });

  it('normalises the configured email', async () => {
    setMode('self-hosted');
    const { task, create } = build({
      ...creds,
      'deployment.bootstrapAdminEmail': '  Admin@Example.COM ',
    });
    await task.onApplicationBootstrap();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ email: 'admin@example.com' }));
  });

  it('replaces an unconfirmed sign-up that squats the admin email', async () => {
    setMode('self-hosted');
    const { task, create, update } = build(creds, 0, { id: 'u1', verifiedAt: null });
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ role: EnumUserRole.ADMIN, verifiedAt: expect.any(Date) })
    );
  });

  it('leaves a confirmed account with that email alone', async () => {
    setMode('self-hosted');
    const { task, create, update } = build(creds, 0, { id: 'u1', verifiedAt: new Date() });
    await task.onApplicationBootstrap();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
