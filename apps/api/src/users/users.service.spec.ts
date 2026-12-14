import { EnumUserProvider, EnumUserRole, UserOrm } from '@statter/database';
import { Repository } from 'typeorm';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const params = {
    email: 'a@example.com',
    username: 'a',
    firstName: 'A',
    provider: EnumUserProvider.GITHUB,
    verifiedAt: new Date('2026-01-01'),
  };

  const setup = (opts: { existing?: Partial<UserOrm> | null } = {}) => {
    const order: string[] = [];
    const repo = {
      count: jest.fn().mockResolvedValue(2),
      findOne: jest.fn().mockResolvedValue(opts.existing === undefined ? null : opts.existing),
      save: jest.fn().mockImplementation(async (value) => {
        order.push('save');
        return { id: 'u1', ...value };
      }),
    };
    const manager = {
      query: jest.fn().mockImplementation(async () => {
        order.push('lock');
      }),
      getRepository: () => repo,
    };
    const service = new UsersService({
      ...repo,
      manager: { transaction: async (run: (m: unknown) => unknown) => run(manager) },
    } as unknown as Repository<UserOrm>);
    return { service, repo, manager, order };
  };

  describe('createAsFirstAdmin', () => {
    const regParams = { ...params, provider: EnumUserProvider.EMAIL, verifiedAt: null };

    it('counts inside the transaction, after taking the advisory lock', async () => {
      const { service, order, manager, repo } = setup();
      repo.count.mockImplementation(async () => {
        order.push('count');
        return 0;
      });
      await service.createAsFirstAdmin(regParams);
      expect(manager.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock($1)',
        expect.any(Array)
      );
      expect(order).toEqual(['lock', 'count', 'save']);
    });

    it('makes the first user a verified administrator', async () => {
      const { service, repo } = setup();
      repo.count.mockResolvedValue(0);
      const result = await service.createAsFirstAdmin(regParams);
      expect(result.isFirst).toBe(true);
      expect(repo.count).toHaveBeenCalledWith({ withDeleted: true });
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ role: EnumUserRole.ADMIN, verifiedAt: expect.any(Date) })
      );
    });

    it('leaves a later sign-up unverified and without a role', async () => {
      const { service, repo } = setup();
      repo.count.mockResolvedValue(1);
      const result = await service.createAsFirstAdmin(regParams);
      expect(result.isFirst).toBe(false);
      expect(repo.save).toHaveBeenCalledWith(regParams);
    });
  });

  describe('upsert (OAuth)', () => {
    it('drops the password of an unverified account it takes over', async () => {
      const { service, repo } = setup({ existing: { id: 'u1', verifiedAt: null } });
      await service.upsert(params);
      expect(repo.save).toHaveBeenCalledWith({ ...params, id: 'u1', passwordHash: null });
    });

    it('links a verified account without touching its password', async () => {
      const { service, repo } = setup({ existing: { id: 'u1', verifiedAt: new Date() } });
      await service.upsert(params);
      expect(repo.save).toHaveBeenCalledWith({ ...params, id: 'u1' });
    });

    it('creates a new account when none exists', async () => {
      const { service, repo } = setup({ existing: null });
      await service.upsert(params);
      expect(repo.save).toHaveBeenCalledWith(params);
    });
  });

  describe('upsertAsFirstAdmin (OAuth, self-hosted)', () => {
    it('promotes a brand-new first user and drops nothing', async () => {
      const { service, repo, order } = setup({ existing: null });
      repo.count.mockResolvedValue(0);
      await service.upsertAsFirstAdmin(params);
      expect(order[0]).toBe('lock');
      expect(repo.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ role: EnumUserRole.ADMIN })
      );
    });

    it('drops the password of an unverified account', async () => {
      const { service, repo } = setup({ existing: { id: 'u1', verifiedAt: null } });
      await service.upsertAsFirstAdmin(params);
      expect(repo.save).toHaveBeenCalledWith({ ...params, id: 'u1', passwordHash: null });
    });
  });

  describe('lookups', () => {
    it('counts all users, deleted ones included', async () => {
      const { service, repo } = setup();
      await service.countAll();
      expect(repo.count).toHaveBeenCalledWith({ withDeleted: true });
    });

    it('finds by the normalised email first', async () => {
      const { service, repo } = setup({ existing: { id: 'u1' } });
      await service.findByEmail('  A@Example.COM ');
      expect(repo.findOne).toHaveBeenCalledTimes(1);
      expect(repo.findOne.mock.calls[0][0].where.email).toBe('a@example.com');
    });

    it('falls back to a case-insensitive match for legacy rows', async () => {
      const { service, repo } = setup({ existing: null });
      repo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'legacy' });
      await expect(service.findByEmail('a@example.com')).resolves.toEqual({ id: 'legacy' });
      expect(repo.findOne).toHaveBeenCalledTimes(2);
    });
  });
});
