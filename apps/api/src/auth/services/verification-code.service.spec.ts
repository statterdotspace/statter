import { RedisService } from '../../core/modules/redis/redis.service';
import { VerificationCheck, VerificationType } from '../constants/verification.constants';
import { VerificationCodeService } from './verification-code.service';

const fakeRedis = () => {
  const store = new Map<string, string>();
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
    const code = await service.create(email, VerificationType.CHANGE_PASSWORD);
    await service.create('other@example.com', VerificationType.CHANGE_PASSWORD);
    for (let i = 0; i < VerificationCodeService.OTP_MAX_ATTEMPTS; i++) {
      await service.verify('other@example.com', '000000', VerificationType.CHANGE_PASSWORD);
    }
    expect(await service.verify(email, code, VerificationType.CHANGE_PASSWORD)).toBe(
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
});
