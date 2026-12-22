import { HttpException } from '@nestjs/common';
import { RedisService } from '../../core/modules/redis/redis.service';
import { VerificationCheck, VerificationType } from '../constants/verification.constants';
import { VerificationCodeService } from './verification-code.service';

const fakeRedis = () => {
  const store = new Map<string, string>();
  const sets = new Map<string, Set<string>>();
  return {
    store,
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    setIfAbsent: jest.fn(async (key: string, value: string) => {
      if (store.has(key)) return false;
      store.set(key, value);
      return true;
    }),
    increment: jest.fn(async (key: string) => {
      const next = Number(store.get(key) ?? 0) + 1;
      store.set(key, String(next));
      return next;
    }),
    take: jest.fn(async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    }),
    del: jest.fn(async (key: string) => void store.delete(key)),
    ttl: jest.fn(async (key: string) => (store.has(key) ? 300_000 : -2)),
    addToSet: jest.fn(async (key: string, member: string) => {
      if (!sets.has(key)) sets.set(key, new Set());
      sets.get(key)?.add(member);
    }),
    removeFromSet: jest.fn(async (key: string, member: string) => {
      sets.get(key)?.delete(member);
    }),
    getSetMembers: jest.fn(async (key: string) => [...(sets.get(key) ?? [])]),
  };
};

describe('VerificationCodeService', () => {
  const email = 'admin@example.com';
  const setup = () => {
    const redis = fakeRedis();
    const service = new VerificationCodeService(redis as unknown as RedisService);
    return { redis, service };
  };
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('verifies a correct code once', async () => {
    const { service } = setup();
    const code = await service.create(email, VerificationType.EMAIL);
    expect(await service.verify(email, code, VerificationType.EMAIL)).toBe(
      VerificationCheck.VERIFIED
    );
    expect(await service.verify(email, code, VerificationType.EMAIL)).toBe(
      VerificationCheck.OTP_NOT_FOUND
    );
  });

  it('lets only one of two concurrent correct submissions through', async () => {
    const { service } = setup();
    const code = await service.create(email, VerificationType.LOGIN_TWO_FACTOR);
    const results = await Promise.all([
      service.verify(email, code, VerificationType.LOGIN_TWO_FACTOR),
      service.verify(email, code, VerificationType.LOGIN_TWO_FACTOR),
    ]);
    expect(results.filter((r) => r === VerificationCheck.VERIFIED)).toHaveLength(1);
  });

  it('destroys the code after the allowed number of wrong attempts', async () => {
    const { service } = setup();
    const code = await service.create(email, VerificationType.EMAIL);
    for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS; i++) {
      expect(await service.verify(email, wrong(code), VerificationType.EMAIL)).toBe(
        VerificationCheck.OTP_INVALID
      );
    }
    expect(await service.verify(email, code, VerificationType.EMAIL)).toBe(
      VerificationCheck.OTP_NOT_FOUND
    );
  });

  it('still accepts the right code before the budget is spent', async () => {
    const { service } = setup();
    const code = await service.create(email, VerificationType.EMAIL);
    for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS - 1; i++) {
      await service.verify(email, wrong(code), VerificationType.EMAIL);
    }
    expect(await service.verify(email, code, VerificationType.EMAIL)).toBe(
      VerificationCheck.VERIFIED
    );
  });

  it('resets the attempt counter when a new code is issued', async () => {
    const { service } = setup();
    const first = await service.create(email, VerificationType.EMAIL);
    for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS - 1; i++) {
      await service.verify(email, wrong(first), VerificationType.EMAIL);
    }
    const second = await service.create(email, VerificationType.EMAIL);
    expect(await service.verify(email, second, VerificationType.EMAIL)).toBe(
      VerificationCheck.VERIFIED
    );
  });

  it('keeps attempts separate per email and type', async () => {
    const { service } = setup();
    const code = await service.create(email, VerificationType.LICENSE_CHANGE);
    await service.create('other@example.com', VerificationType.LICENSE_CHANGE);
    for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS; i++) {
      await service.verify('other@example.com', '000000', VerificationType.LICENSE_CHANGE);
    }
    expect(await service.verify(email, code, VerificationType.LICENSE_CHANGE)).toBe(
      VerificationCheck.VERIFIED
    );
  });

  it('is case-insensitive about the email in its keys', async () => {
    const { service } = setup();
    const code = await service.create('Admin@Example.com', VerificationType.EMAIL);
    expect(await service.verify(email, code, VerificationType.EMAIL)).toBe(
      VerificationCheck.VERIFIED
    );
  });

  it('rate-limits re-issuing a license-change code', async () => {
    const { service } = setup();
    await service.create(email, VerificationType.LICENSE_CHANGE);
    await expect(service.create(email, VerificationType.LICENSE_CHANGE)).rejects.toBeInstanceOf(
      HttpException
    );
  });

  it('does not apply the cooldown to other code types', async () => {
    const { service } = setup();
    await service.create(email, VerificationType.LOGIN_TWO_FACTOR);
    await expect(service.create(email, VerificationType.LOGIN_TWO_FACTOR)).resolves.toEqual(
      expect.any(String)
    );
  });

  describe('owner-visible registration codes', () => {
    it('keeps the plaintext for the owner only when asked', async () => {
      const { service } = setup();
      await service.create(email, VerificationType.EMAIL);
      expect(await service.listDisplayCodes()).toEqual([]);

      const code = await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      expect(await service.listDisplayCodes()).toEqual([
        { email, code, expiresAt: expect.any(Date) },
      ]);
    });

    it('never stores the plaintext of other code types', async () => {
      const { service } = setup();
      await service.create(email, VerificationType.LICENSE_CHANGE, { showToOwner: true });
      await service.create(email, VerificationType.LOGIN_TWO_FACTOR, { showToOwner: true });
      expect(await service.listDisplayCodes()).toEqual([]);
    });

    it('removes it once the code is confirmed', async () => {
      const { service } = setup();
      const code = await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      await service.verify(email, code, VerificationType.EMAIL);
      expect(await service.listDisplayCodes()).toEqual([]);
    });

    it('replaces it when a new code is issued, and drops it if mail is on by then', async () => {
      const { service } = setup();
      await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      const second = await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      expect(await service.listDisplayCodes()).toEqual([
        { email, code: second, expiresAt: expect.any(Date) },
      ]);
      await service.create(email, VerificationType.EMAIL);
      expect(await service.listDisplayCodes()).toEqual([]);
    });

    it('removes it when the attempts are used up', async () => {
      const { service } = setup();
      const code = await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS; i++) {
        await service.verify(email, wrong(code), VerificationType.EMAIL);
      }
      expect(await service.listDisplayCodes()).toEqual([]);
    });

    it('prunes index entries whose code has expired', async () => {
      const { service, redis } = setup();
      await service.create(email, VerificationType.EMAIL, { showToOwner: true });
      redis.store.delete(`verification:display:email:${email}`);
      expect(await service.listDisplayCodes()).toEqual([]);
      expect(await redis.getSetMembers('verification:display-index')).toEqual([]);
    });
  });
});
