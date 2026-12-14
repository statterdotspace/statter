import { ConflictException, ExecutionContext } from '@nestjs/common';
import { UsersService } from '../../users/users.service';
import { UserExistsGuard } from './user-exists.guard';

const run = (existing: unknown) => {
  const guard = new UserExistsGuard({
    findByEmail: jest.fn().mockResolvedValue(existing),
  } as unknown as UsersService);
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ body: { email: 'a@example.com' } }) }),
  } as unknown as ExecutionContext;
  return guard.canActivate(context);
};

describe('UserExistsGuard', () => {
  it('lets a new email through', async () => {
    await expect(run(null)).resolves.toBe(true);
  });

  it('lets an unverified (pending) account be registered again', async () => {
    await expect(run({ id: 'u1', verifiedAt: null })).resolves.toBe(true);
  });

  it('conflicts with a verified account', async () => {
    await expect(run({ id: 'u1', verifiedAt: new Date() })).rejects.toBeInstanceOf(
      ConflictException
    );
  });
});
