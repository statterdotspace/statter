import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../core/modules/redis/redis.service';
import { IntegrationStateService } from './integration-state.service';

const setup = () => {
  const store = new Map<string, string>();
  const redis = {
    set: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    take: jest.fn((key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return Promise.resolve(value);
    }),
  };
  const config = { get: jest.fn().mockReturnValue(`k1:${randomBytes(32).toString('base64')}`) };

  return new IntegrationStateService(
    redis as unknown as RedisService,
    config as unknown as ConfigService
  );
};

const params = {
  connectionId: 'conn-1',
  workspaceId: 'ws-1',
  userId: 'user-1',
  purpose: 'install' as const,
};

describe('IntegrationStateService', () => {
  it('accepts a state once', async () => {
    const service = setup();
    const state = await service.issue(params);

    await expect(service.consume(state)).resolves.toMatchObject(params);
  });

  it('refuses a replayed state', async () => {
    const service = setup();
    const state = await service.issue(params);
    await service.consume(state);

    await expect(service.consume(state)).rejects.toMatchObject({ reason: 'replayed' });
  });

  it('refuses a state it never issued', async () => {
    const issuer = setup();
    const other = setup();

    await expect(other.consume(await issuer.issue(params))).rejects.toMatchObject({
      reason: 'signature',
    });
  });
});
