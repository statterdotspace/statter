import { EnumUserProvider, UserOrm } from '@statter/database';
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
    const repo = {
      findOne: jest.fn().mockResolvedValue(opts.existing === undefined ? null : opts.existing),
      save: jest.fn().mockImplementation(async (value) => ({ id: 'u1', ...value })),
    };
    const service = new UsersService(repo as unknown as Repository<UserOrm>);
    return { service, repo };
  };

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

  describe('lookups', () => {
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
