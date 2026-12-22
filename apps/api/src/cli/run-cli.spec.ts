import { ConfigService } from '@nestjs/config';
import { EnumUserRole, type InstanceLicenseOrm, type UserOrm } from '@statter/database';
import { resetDeploymentModeForTests } from '@statter/utils';
import * as bcrypt from 'bcrypt';
import { resetEditionState } from '../core/lib/edition-state';
import type { MailTransport } from '../core/modules/mailer/transports/mail-transport.interface';
import { LicenseServerError } from '../license/lib/license-server.client';
import { openLicenseToken } from '../license/lib/license-token-codec';
import {
  signForgedLicense,
  signLicense,
  trustTestKey,
  untrustTestKey,
} from '../license/testing/license-fixtures';
import type { CliDatabase, CliDeps } from './cli.types';
import { runCli } from './run-cli';

const NOW = new Date('2030-01-01T00:00:00.000Z');
const SECRETS_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
const SMTP_PASSWORD = 'smtp-super-secret-pw';
const GENERATED_PASSWORD = 'f'.repeat(16) + 'e'.repeat(16);
const VALID_ENV: NodeJS.ProcessEnv = {
  DEPLOYMENT_MODE: 'self-hosted',
  JWT_SECRET: 'jwt-' + 'abcdefghijklmnopqrstuvwxyz0123456789',
  INTERNAL_API_KEY: 'int-' + 'zyxwvutsrqponmlkjihgfedcba9876543210',
  DB_PASSWORD: 'db-pass-1234',
  MONITOR_SECRETS_KEY: SECRETS_KEY,
  INTEGRATION_SECRETS_KEYS: `k1:${Buffer.from('fedcba9876543210fedcba9876543210').toString('base64')}`,
};

const configOf = (
  mail: Record<string, unknown> = {},
  monitorSecrets: Record<string, unknown> = {}
) =>
  new ConfigService({
    mail: {
      driver: 'smtp',
      resendApiKey: '',
      fromEmail: 'noreply@example.com',
      smtp: {
        host: 'smtp.example.com',
        port: 587,
        secure: false,
        requireTls: true,
        user: 'mailer',
        password: SMTP_PASSWORD,
      },
      ...mail,
    },
    monitorSecrets: { key: SECRETS_KEY, ...monitorSecrets },
    database: { host: 'db', port: 5432, username: 'u', password: 'db-secret-pw', database: 'd' },
  });

const user = (overrides: Partial<UserOrm> = {}) =>
  ({
    id: 'user-1',
    email: 'admin@example.com',
    role: EnumUserRole.ADMIN,
    verifiedAt: NOW,
    passwordHash: 'old-hash',
    createdAt: NOW,
    ...overrides,
  }) as UserOrm;

const licenseRow = (overrides: Partial<InstanceLicenseOrm> = {}) =>
  ({
    id: 1,
    instanceId: 'instance-1',
    licenseToken: null,
    licenseFingerprint: null,
    lastValidatedAt: null,
    lastValidationError: null,
    revokedAt: null,
    ...overrides,
  }) as InstanceLicenseOrm;

const setup = (
  options: {
    config?: ConfigService;
    users?: UserOrm[];
    row?: InstanceLicenseOrm;
    stdin?: string;
    transport?: Partial<MailTransport>;
    call?: jest.Mock;
    openDatabaseError?: Error;
    env?: NodeJS.ProcessEnv;
  } = {}
) => {
  const users = options.users ?? [user()];
  let row = options.row ?? licenseRow();

  const usersRepo = {
    // The legacy case-insensitive scan (a `Raw` condition) is not modelled: only the exact match is.
    findOne: jest.fn(async ({ where }: { where: { email: unknown } }) => {
      if (typeof where.email !== 'string') return null;
      const wanted = where.email;
      return users.find((candidate) => candidate.email === wanted) ?? null;
    }),
    find: jest.fn(async () => users.filter((candidate) => candidate.role === EnumUserRole.ADMIN)),
    save: jest.fn(async (entity: Partial<UserOrm>) => {
      const target = users.find((candidate) => candidate.id === entity.id);
      if (target) Object.assign(target, entity);
      return entity;
    }),
  };
  const licensesRepo = {
    findOne: jest.fn(async () => row),
    update: jest.fn(async (_id: number, patch: Partial<InstanceLicenseOrm>) => {
      row = { ...row, ...patch };
    }),
  };
  const close = jest.fn().mockResolvedValue(undefined);
  const db = { users: usersRepo, licenses: licensesRepo, close } as unknown as CliDatabase;

  const transport: MailTransport = {
    send: jest.fn().mockResolvedValue(undefined),
    sendMany: jest.fn().mockResolvedValue(undefined),
    ...options.transport,
  };
  const call = options.call ?? jest.fn().mockResolvedValue({ ok: true });
  const openDatabase = jest.fn(async () => {
    if (options.openDatabaseError) throw options.openDatabaseError;
    return db;
  });

  const deps: CliDeps = {
    env: options.env ?? VALID_ENV,
    now: () => NOW,
    loadConfig: async () => options.config ?? configOf(),
    createMailTransport: jest.fn(() => transport),
    openDatabase,
    licenseServer: { call },
    generatePassword: () => GENERATED_PASSWORD,
    mailTimeoutMs: 20,
  };

  const out: string[] = [];
  const err: string[] = [];
  const io = {
    readStdin: async () => options.stdin ?? '',
    out: (line: string) => out.push(line),
    err: (line: string) => err.push(line),
  };
  const run = async (...argv: string[]) => {
    const code = await runCli(argv, deps, io);
    return { code, out: out.join('\n'), err: err.join('\n'), all: [...out, ...err].join('\n') };
  };

  return {
    run,
    deps,
    transport,
    usersRepo,
    licensesRepo,
    close,
    call,
    openDatabase,
    users,
    row: () => row,
  };
};

describe('runCli', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    resetDeploymentModeForTests();
    resetEditionState();
    trustTestKey();
  });

  afterEach(() => {
    process.env = originalEnv;
    resetDeploymentModeForTests();
    resetEditionState();
    untrustTestKey();
  });

  describe('dispatch', () => {
    it('rejects an unknown command with exit 2', async () => {
      const result = await setup().run('nope');
      expect(result.code).toBe(2);
      expect(result.err).toMatch(/^usage:/);
    });

    it('rejects a missing command and inherited property names', async () => {
      const { run } = setup();
      expect((await run()).code).toBe(2);
      expect((await run('constructor')).code).toBe(2);
    });

    it('rejects unknown flags without echoing them', async () => {
      const result = await setup().run('mail-status', '--secret=hunter2-value');
      expect(result.code).toBe(2);
      expect(result.all).not.toContain('hunter2-value');
    });

    it('reports a database failure by code only', async () => {
      const result = await setup({
        openDatabaseError: Object.assign(new Error('password=db-secret-pw'), {
          code: 'ECONNREFUSED',
        }),
      }).run('list-admins');
      expect(result.code).toBe(1);
      expect(result.err).toBe('Failed to connect to the database: ECONNREFUSED');
      expect(result.all).not.toContain('db-secret-pw');
    });
  });

  describe('validate-env', () => {
    it('prints ok for a valid environment', async () => {
      const result = await setup().run('validate-env');
      expect(result).toMatchObject({ code: 0, out: 'ok', err: '' });
    });

    it('checks as self-hosted even when DEPLOYMENT_MODE=cloud', async () => {
      const env = { ...VALID_ENV, DEPLOYMENT_MODE: 'cloud', JWT_SECRET: 'short' };
      const result = await setup({ env }).run('validate-env');
      expect(result.code).toBe(1);
      expect(result.err).toBe('- JWT_SECRET must be at least 32 characters');
    });

    it('lists every problem, one per line, without values', async () => {
      const env = {
        ...VALID_ENV,
        JWT_SECRET: 'changeme',
        DB_PASSWORD: undefined,
        MONITOR_SECRETS_KEY: 'bm90LWEta2V5',
      };
      const result = await setup({ env }).run('validate-env');
      expect(result.code).toBe(1);
      const lines = result.err.split('\n');
      expect(lines.length).toBe(3);
      expect(lines.every((line) => line.startsWith('- '))).toBe(true);
      expect(result.out).toBe('');
      expect(result.all).not.toContain('bm90LWEta2V5');
    });

    it('does not touch the database', async () => {
      const ctx = setup();
      await ctx.run('validate-env');
      expect(ctx.openDatabase).not.toHaveBeenCalled();
    });
  });

  describe('mail-status', () => {
    it('prints key=value lines without secrets', async () => {
      const result = await setup().run('mail-status');
      expect(result.code).toBe(0);
      expect(result.out.split('\n')).toEqual([
        'driver=smtp',
        'from=noreply@example.com',
        'smtp_host=smtp.example.com',
        'smtp_port=587',
        'smtp_secure=false',
        'smtp_require_tls=true',
        'configured=true',
      ]);
      expect(result.all).not.toContain(SMTP_PASSWORD);
    });

    it('is not configured for the log driver or a missing host', async () => {
      expect(
        (await setup({ config: configOf({ driver: 'log' }) }).run('mail-status')).out
      ).toContain('configured=false');
      const noHost = configOf({
        smtp: { host: '', port: 587, secure: false, requireTls: true, user: '', password: '' },
      });
      expect((await setup({ config: noHost }).run('mail-status')).out).toContain(
        'configured=false'
      );
    });

    it('exits 3 on an invalid configuration', async () => {
      const ctx = setup();
      ctx.deps.loadConfig = async () => {
        throw new Error('Invalid MAIL_DRIVER "x"');
      };
      const result = await runCli(['mail-status'], ctx.deps, {
        readStdin: async () => '',
        out: jest.fn(),
        err: jest.fn(),
      });
      expect(result).toBe(3);
    });
  });

  describe('send-test-mail', () => {
    it('sends the test message and reports the driver', async () => {
      const ctx = setup();
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result).toMatchObject({ code: 0, out: 'sent via smtp to ops@example.com' });
      expect(ctx.transport.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'ops@example.com',
          subject: 'Statter test email',
          text: 'This is a test message from your Statter instance.',
        })
      );
    });

    it('exits 3 for the log driver without sending', async () => {
      const ctx = setup({ config: configOf({ driver: 'log' }) });
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result).toMatchObject({ code: 3, err: 'MAIL_DRIVER=log does not deliver mail' });
      expect(ctx.transport.send).not.toHaveBeenCalled();
    });

    it('exits 3 when the driver has no credentials', async () => {
      const ctx = setup({ config: configOf({ driver: 'resend', resendApiKey: '' }) });
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result.code).toBe(3);
      expect(ctx.transport.send).not.toHaveBeenCalled();
    });

    it.each([
      [[]],
      [['--to', 'not-an-email']],
      [['--to', 'a b@example.com']],
      [['--to', `${'a'.repeat(250)}@example.com`]],
    ])('rejects a missing or invalid address %j with exit 2', async (flags: string[]) => {
      const ctx = setup();
      const result = await ctx.run('send-test-mail', ...flags);
      expect(result.code).toBe(2);
      expect(ctx.transport.send).not.toHaveBeenCalled();
    });

    it('shows only the error code and never credentials', async () => {
      const ctx = setup({
        transport: {
          send: jest.fn().mockRejectedValue(
            Object.assign(new Error(`Invalid login: 535 mailer:${SMTP_PASSWORD}`), {
              code: 'EAUTH',
            })
          ),
        },
      });
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result).toMatchObject({ code: 1, err: 'Failed to send: EAUTH' });
      expect(result.all).not.toContain(SMTP_PASSWORD);
    });

    it('does not trust a code that looks like a message', async () => {
      const ctx = setup({
        transport: {
          send: jest
            .fn()
            .mockRejectedValue(Object.assign(new Error('x'), { code: `bad ${SMTP_PASSWORD}` })),
        },
      });
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result.err).toBe('Failed to send: unknown');
      expect(result.all).not.toContain(SMTP_PASSWORD);
    });

    it('times out a transport that never answers', async () => {
      const ctx = setup({ transport: { send: jest.fn(() => new Promise<void>(() => undefined)) } });
      const result = await ctx.run('send-test-mail', '--to', 'ops@example.com');
      expect(result).toMatchObject({ code: 1, err: 'Failed to send: ETIMEDOUT' });
    });
  });

  describe('reset-admin-password', () => {
    it('generates a password, prints only PASSWORD=<value> and keeps the rest of the user', async () => {
      const ctx = setup();
      const result = await ctx.run('reset-admin-password', '--email', 'ADMIN@example.com');
      expect(result).toMatchObject({ code: 0, out: `PASSWORD=${GENERATED_PASSWORD}`, err: '' });

      const saved = ctx.users[0];
      expect(await bcrypt.compare(GENERATED_PASSWORD, saved.passwordHash as string)).toBe(true);
      expect(saved).toMatchObject({ role: EnumUserRole.ADMIN, verifiedAt: NOW });
      expect(ctx.close).toHaveBeenCalled();
    });

    it('sets a password from stdin and prints nothing', async () => {
      const password = 'correct horse battery';
      const ctx = setup({ stdin: `${password}\nignored second line\n` });
      const result = await ctx.run(
        'reset-admin-password',
        '--email',
        'admin@example.com',
        '--password-stdin'
      );
      expect(result).toMatchObject({ code: 0, out: '', err: '' });
      expect(await bcrypt.compare(password, ctx.users[0].passwordHash as string)).toBe(true);
    });

    it('rejects a short stdin password without touching the database', async () => {
      const ctx = setup({ stdin: 'short-pw\n' });
      const result = await ctx.run(
        'reset-admin-password',
        '--email',
        'admin@example.com',
        '--password-stdin'
      );
      expect(result.code).toBe(1);
      expect(result.all).not.toContain('short-pw');
      expect(ctx.openDatabase).not.toHaveBeenCalled();
      expect(ctx.users[0].passwordHash).toBe('old-hash');
    });

    it('rejects an empty stdin and a placeholder password', async () => {
      expect(
        (
          await setup({ stdin: '' }).run(
            'reset-admin-password',
            '--email',
            'a@example.com',
            '--password-stdin'
          )
        ).code
      ).toBe(1);
      const placeholder = setup({ stdin: 'please-change-me-now\n' });
      const result = await placeholder.run(
        'reset-admin-password',
        '--email',
        'admin@example.com',
        '--password-stdin'
      );
      expect(result.code).toBe(1);
      expect(result.all).not.toContain('please-change-me-now');
    });

    it('exits 4 when the user does not exist', async () => {
      const ctx = setup();
      const result = await ctx.run('reset-admin-password', '--email', 'ghost@example.com');
      expect(result).toMatchObject({ code: 4, err: 'user not found', out: '' });
      expect(result.all).not.toContain(GENERATED_PASSWORD);
    });

    it('requires --email', async () => {
      expect((await setup().run('reset-admin-password')).code).toBe(2);
    });

    it('closes the database when the lookup fails', async () => {
      const ctx = setup();
      ctx.usersRepo.findOne.mockRejectedValue(Object.assign(new Error('boom'), { code: '57P01' }));
      const result = await ctx.run('reset-admin-password', '--email', 'admin@example.com');
      expect(result).toMatchObject({ code: 1, err: 'error: 57P01' });
      expect(ctx.close).toHaveBeenCalled();
    });
  });

  describe('list-admins', () => {
    it('prints email, role and verified separated by tabs', async () => {
      const ctx = setup({
        users: [user(), user({ id: 'u2', email: 'second@example.com', verifiedAt: null })],
      });
      const result = await ctx.run('list-admins');
      expect(result.code).toBe(0);
      expect(result.out.split('\n')).toEqual([
        `admin@example.com\t${EnumUserRole.ADMIN}\ttrue`,
        `second@example.com\t${EnumUserRole.ADMIN}\tfalse`,
      ]);
    });

    it('prints nothing when there are no admins', async () => {
      expect(await setup({ users: [] }).run('list-admins')).toMatchObject({ code: 0, out: '' });
    });

    it('exits 1 when the database is unreachable', async () => {
      const result = await setup({ openDatabaseError: new Error('x') }).run('list-admins');
      expect(result).toMatchObject({ code: 1, err: 'Failed to connect to the database: unknown' });
    });
  });

  describe('license commands', () => {
    const nowSec = Math.floor(NOW.getTime() / 1000);
    const licenseKey = () => signLicense({ iat: nowSec - 3600, exp: nowSec + 86_400 * 30 });

    describe('license-status', () => {
      it('reports Community with no token', async () => {
        const result = await setup().run('license-status');
        expect(result.code).toBe(0);
        expect(result.out.split('\n')).toEqual([
          'edition=community',
          'state=none',
          'fingerprint=',
          'expires_at=',
          'last_validated_at=',
          'grace_ends_at=',
          'instance_id=instance-1',
          'last_error=',
        ]);
      });

      it('reads only: no row means an empty status and nothing is written', async () => {
        const ctx = setup();
        ctx.licensesRepo.findOne.mockResolvedValue(null);
        const result = await ctx.run('license-status');
        expect(result.code).toBe(0);
        expect(result.out.split('\n')).toEqual([
          'edition=community',
          'state=none',
          'fingerprint=',
          'expires_at=',
          'last_validated_at=',
          'grace_ends_at=',
          'instance_id=',
          'last_error=',
        ]);
        expect(ctx.licensesRepo.update).not.toHaveBeenCalled();
        expect(ctx.licensesRepo).not.toHaveProperty('createQueryBuilder');
      });

      it('reports an active enterprise license without the token', async () => {
        const key = licenseKey();
        const activated = setup({ stdin: `${key}\n` });
        await activated.run('activate-license', '--key-stdin');

        const status = setup({ row: activated.row() });
        const result = await status.run('license-status');
        expect(result.out).toContain('edition=enterprise');
        expect(result.out).toContain('state=active');
        expect(result.out).toContain(
          `expires_at=${new Date((nowSec + 86_400 * 30) * 1000).toISOString()}`
        );
        expect(result.all).not.toContain(key);
      });

      it('reports a stored token that cannot be decrypted', async () => {
        const activated = setup({ stdin: `${licenseKey()}\n` });
        await activated.run('activate-license', '--key-stdin');
        const wrongKey = configOf(
          {},
          { key: Buffer.from('ffffffffffffffffffffffffffffffff').toString('base64') }
        );
        const result = await setup({ row: activated.row(), config: wrongKey }).run(
          'license-status'
        );
        expect(result.out).toContain('edition=community');
        expect(result.out).toContain('last_error=decrypt_failed');
      });
    });

    describe('activate-license', () => {
      it('activates, stores the token sealed and never prints the key', async () => {
        const key = licenseKey();
        const ctx = setup({ stdin: `  ${key}  \n` });
        const result = await ctx.run('activate-license', '--key-stdin');

        expect(result.code).toBe(0);
        expect(result.out.split('\n')).toEqual([
          `edition=enterprise state=active expires_at=${new Date((nowSec + 86_400 * 30) * 1000).toISOString()}`,
          'The running API applies this within a minute.',
        ]);
        expect(result.all).not.toContain(key);
        expect(ctx.call).toHaveBeenCalledWith(
          'activate',
          { licenseKey: key, instanceId: 'instance-1' },
          'lic-1'
        );

        const stored = ctx.row();
        expect(stored.licenseToken).not.toBe(key);
        expect(openLicenseToken(stored.licenseToken as string, SECRETS_KEY)).toBe(key);
        expect(stored.lastValidatedAt).toEqual(NOW);
        expect(stored.activatedByUserId).toBeNull();
      });

      it('frees the previous activation first, ignoring a failure there', async () => {
        const previous = signLicense({ lid: 'lic-old', iat: nowSec - 3600, exp: nowSec + 86_400 });
        const first = setup({ stdin: `${previous}\n` });
        await first.run('activate-license', '--key-stdin');

        const call = jest
          .fn()
          .mockRejectedValueOnce(new LicenseServerError('network'))
          .mockResolvedValueOnce({ ok: true });
        const next = licenseKey();
        const ctx = setup({ stdin: `${next}\n`, row: first.row(), call });
        const result = await ctx.run('activate-license', '--key-stdin');

        expect(result.code).toBe(0);
        expect(call.mock.calls.map(([action]) => action)).toEqual(['deactivate', 'activate']);
        expect(call.mock.calls[0][1].licenseKey).toBe(previous);
      });

      it('keeps a renewed token for the same license', async () => {
        const key = licenseKey();
        const renewed = signLicense({ iat: nowSec - 60, exp: nowSec + 86_400 * 90 });
        const ctx = setup({
          stdin: `${key}\n`,
          call: jest.fn().mockResolvedValue({ ok: true, renewedToken: renewed }),
        });
        const result = await ctx.run('activate-license', '--key-stdin');
        expect(result.code).toBe(0);
        expect(openLicenseToken(ctx.row().licenseToken as string, SECRETS_KEY)).toBe(renewed);
      });

      it('requires --key-stdin and a non-empty key', async () => {
        expect((await setup({ stdin: licenseKey() }).run('activate-license')).code).toBe(2);
        expect((await setup({ stdin: '\n' }).run('activate-license', '--key-stdin')).code).toBe(2);
      });

      it('refuses a key passed as an argument', async () => {
        const key = licenseKey();
        const result = await setup().run('activate-license', key);
        expect(result.code).toBe(2);
        expect(result.all).not.toContain(key);
      });

      it('rejects a forged or malformed key locally', async () => {
        const forged = signForgedLicense();
        const ctx = setup({ stdin: `${forged}\n` });
        const result = await ctx.run('activate-license', '--key-stdin');
        expect(result).toMatchObject({ code: 1, err: 'invalid license' });
        expect(result.all).not.toContain(forged);
        expect(ctx.call).not.toHaveBeenCalled();
        expect(ctx.openDatabase).not.toHaveBeenCalled();
      });

      it('rejects an expired key locally', async () => {
        const expired = signLicense({ iat: nowSec - 86_400 * 30, exp: nowSec - 86_400 });
        const result = await setup({ stdin: `${expired}\n` }).run(
          'activate-license',
          '--key-stdin'
        );
        expect(result).toMatchObject({ code: 1, err: 'expired license' });
        expect(result.all).not.toContain(expired);
      });

      it.each(['activation_limit_reached', 'revoked', 'rate_limited', 'network'] as const)(
        'reports a license server refusal (%s) without saving',
        async (code) => {
          const key = licenseKey();
          const ctx = setup({
            stdin: `${key}\n`,
            call: jest.fn().mockRejectedValue(new LicenseServerError(code)),
          });
          const result = await ctx.run('activate-license', '--key-stdin');
          expect(result.code).toBe(1);
          expect(result.err).toContain(code);
          expect(result.all).not.toContain(key);
          expect(ctx.licensesRepo.update).not.toHaveBeenCalled();
        }
      );

      it('exits 3 when the secrets key is missing and saves nothing', async () => {
        const key = licenseKey();
        const ctx = setup({ stdin: `${key}\n`, config: configOf({}, { key: undefined }) });
        const result = await ctx.run('activate-license', '--key-stdin');
        expect(result.code).toBe(3);
        expect(result.all).not.toContain(key);
        expect(ctx.licensesRepo.update).not.toHaveBeenCalled();
      });
    });

    describe('deactivate-license', () => {
      it('calls the server, clears the license and keeps the instance id', async () => {
        const key = licenseKey();
        const activated = setup({ stdin: `${key}\n` });
        await activated.run('activate-license', '--key-stdin');

        const ctx = setup({ row: activated.row() });
        const result = await ctx.run('deactivate-license');
        expect(result.code).toBe(0);
        expect(result.out).toContain('edition=community state=none');
        expect(result.all).not.toContain(key);
        expect(ctx.call).toHaveBeenCalledWith(
          'deactivate',
          { licenseKey: key, instanceId: 'instance-1' },
          'lic-1'
        );
        expect(ctx.row()).toMatchObject({
          licenseToken: null,
          licenseFingerprint: null,
          instanceId: 'instance-1',
        });
      });

      it('still clears when the server cannot be reached', async () => {
        const activated = setup({ stdin: `${licenseKey()}\n` });
        await activated.run('activate-license', '--key-stdin');

        const ctx = setup({
          row: activated.row(),
          call: jest.fn().mockRejectedValue(new LicenseServerError('network')),
        });
        const result = await ctx.run('deactivate-license');
        expect(result.code).toBe(0);
        expect(ctx.row().licenseToken).toBeNull();
      });

      it('succeeds with no license and skips the server', async () => {
        const ctx = setup();
        expect((await ctx.run('deactivate-license')).code).toBe(0);
        expect(ctx.call).not.toHaveBeenCalled();
      });
    });
  });
});
