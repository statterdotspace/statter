import { randomBytes } from 'crypto';
import { isSealedSecret, openSecret, sealSecret } from '@statter/utils';
import { MonitorType } from '@statter/database';
import { sealDatabasePassword } from './seal-database-password';

const key = randomBytes(32).toString('base64');

describe('sealDatabasePassword', () => {
  it('seals a new password so that only the key opens it', () => {
    const sealed = sealDatabasePassword(
      MonitorType.POSTGRES,
      { host: 'db', password: 'pw' },
      null,
      key
    );

    expect(isSealedSecret(sealed?.password)).toBe(true);
    expect(openSecret(sealed?.password as string, key)).toBe('pw');
    expect(() =>
      openSecret(sealed?.password as string, randomBytes(32).toString('base64'))
    ).toThrow();
  });

  it('keeps the stored password when the patch omits it', () => {
    const stored = sealSecret('pw', key);
    const result = sealDatabasePassword(
      MonitorType.REDIS,
      { host: 'db', port: 6379 },
      { type: MonitorType.REDIS, config: { host: 'db', port: 6379, password: stored } },
      key
    );

    expect(result?.password).toBe(stored);
  });

  it.each([
    ['host', MonitorType.REDIS, { host: 'evil.example.com', port: 6379 }],
    ['port', MonitorType.REDIS, { host: 'db', port: 6380 }],
    ['type', MonitorType.POSTGRES, { host: 'db', port: 6379 }],
  ])('drops the stored password when the %s changes', (_field, type, config) => {
    const stored = sealSecret('pw', key);
    const existing = {
      type: MonitorType.REDIS,
      config: { host: 'db', port: 6379, password: stored },
    };

    expect(sealDatabasePassword(type, config, existing, key)).toEqual(config);
    expect(sealDatabasePassword(type, { ...config, password: stored }, existing, key)).toEqual(
      config
    );
  });

  it('drops the password on null', () => {
    const stored = sealSecret('pw', key);
    const result = sealDatabasePassword(
      MonitorType.MYSQL,
      { host: 'db', password: null },
      { type: MonitorType.MYSQL, config: { host: 'db', password: stored } },
      key
    );

    expect(result).toEqual({ host: 'db' });
  });

  it('does not re-seal the stored value', () => {
    const stored = sealSecret('pw', key);
    const result = sealDatabasePassword(
      MonitorType.MONGODB,
      { host: 'db', port: 27017, password: stored },
      { type: MonitorType.MONGODB, config: { host: 'db', port: 27017, password: stored } },
      key
    );

    expect(result?.password).toBe(stored);
  });

  it('leaves other monitor types alone', () => {
    const config = { host: 'example.com', port: 22, password: 'x' };

    expect(sealDatabasePassword(MonitorType.TCP, config, null, key)).toBe(config);
  });

  it('fails loudly without a key', () => {
    expect(() =>
      sealDatabasePassword(MonitorType.POSTGRES, { host: 'db', password: 'pw' }, null, undefined)
    ).toThrow(/MONITOR_SECRETS_KEY/);
  });
});
