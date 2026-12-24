import { randomBytes } from 'crypto';
import { resetDeploymentModeForTests } from '@statter/utils';
import { validateEnvironment } from './validate-environment';

const key = () => randomBytes(32).toString('base64');

const goodEnv = (): NodeJS.ProcessEnv => ({
  JWT_SECRET: randomBytes(32).toString('hex'),
  INTERNAL_API_KEY: randomBytes(32).toString('hex'),
  MONITOR_SECRETS_KEY: key(),
  INTEGRATION_SECRETS_KEYS: `k1:${key()},k0:${key()}`,
  DATABASE_URL: `postgres://statter:${randomBytes(24).toString('hex')}@database:5432/statter`,
  REDIS_URL: `redis://:${randomBytes(24).toString('hex')}@redis:6379`,
});

describe('validateEnvironment', () => {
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

  it('accepts strong secrets', () => {
    setMode('self-hosted');
    expect(() => validateEnvironment(goodEnv())).not.toThrow();
  });

  it('does nothing in cloud, whatever the values are', () => {
    setMode('cloud');
    expect(() => validateEnvironment({ JWT_SECRET: 'change-me' })).not.toThrow();
  });

  it('lists every problem at once and never prints a secret value', () => {
    setMode('self-hosted');
    const env = {
      ...goodEnv(),
      JWT_SECRET: 'change-me',
      INTERNAL_API_KEY: 'short-but-unique-value',
      MONITOR_SECRETS_KEY: 'not-base64-key-of-32-bytes',
      INTEGRATION_SECRETS_KEYS: '',
    };

    let message = '';
    try {
      validateEnvironment(env);
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('JWT_SECRET');
    expect(message).toContain('INTERNAL_API_KEY must be at least 32 characters');
    expect(message).toContain('MONITOR_SECRETS_KEY must be 32 bytes, base64-encoded');
    expect(message).toContain('INTEGRATION_SECRETS_KEYS is not set');
    expect(message).not.toContain('short-but-unique-value');
    expect(message).not.toContain('not-base64-key-of-32-bytes');
  });

  it.each(['secret', 'change-me-please-change-me-please-xx', '   '])('rejects weak value %p', (value) => {
    setMode('self-hosted');
    expect(() => validateEnvironment({ ...goodEnv(), JWT_SECRET: value })).toThrow(/JWT_SECRET/);
  });

  it('accepts a missing or valid TRUST_PROXY_HOPS and rejects a malformed one', () => {
    setMode('self-hosted');
    expect(() => validateEnvironment({ ...goodEnv(), TRUST_PROXY_HOPS: '2' })).not.toThrow();
    expect(() => validateEnvironment({ ...goodEnv(), TRUST_PROXY_HOPS: 'abc' })).toThrow(
      /TRUST_PROXY_HOPS must be a whole number from 0 to 10/
    );
  });

  it('rejects a malformed keyring', () => {
    setMode('self-hosted');
    expect(() => validateEnvironment({ ...goodEnv(), INTEGRATION_SECRETS_KEYS: key() })).toThrow(
      /INTEGRATION_SECRETS_KEYS must be "kid:base64key"/
    );
    expect(() =>
      validateEnvironment({ ...goodEnv(), INTEGRATION_SECRETS_KEYS: 'k1:AAAA' })
    ).toThrow(/32 bytes/);
  });

  it('rejects a repetitive JWT_SECRET / INTERNAL_API_KEY without printing it', () => {
    setMode('self-hosted');
    const repeated = 'a'.repeat(40);
    let message = '';
    try {
      validateEnvironment({ ...goodEnv(), JWT_SECRET: repeated, INTERNAL_API_KEY: 'ab'.repeat(20) });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('JWT_SECRET is too repetitive');
    expect(message).toContain('INTERNAL_API_KEY is too repetitive');
    expect(message).not.toContain(repeated);
  });

  it('rejects trivial base64 keys (all zeros, one repeated byte)', () => {
    setMode('self-hosted');
    const zeros = Buffer.alloc(32, 0).toString('base64');
    const sevens = Buffer.alloc(32, 7).toString('base64');
    expect(() => validateEnvironment({ ...goodEnv(), MONITOR_SECRETS_KEY: zeros })).toThrow(
      /MONITOR_SECRETS_KEY is a trivial key/
    );
    expect(() =>
      validateEnvironment({ ...goodEnv(), INTEGRATION_SECRETS_KEYS: `k1:${sevens}` })
    ).toThrow(/INTEGRATION_SECRETS_KEYS .*trivial key/);
  });

  it('requires a DATABASE_URL with a real password in self-hosted', () => {
    setMode('self-hosted');
    expect(() => validateEnvironment({ ...goodEnv(), DATABASE_URL: '' })).toThrow(
      /DATABASE_URL is not set/
    );
    expect(() =>
      validateEnvironment({ ...goodEnv(), DATABASE_URL: 'postgres://statter@db:5432/statter' })
    ).toThrow(/DATABASE_URL has no password/);
    expect(() =>
      validateEnvironment({ ...goodEnv(), DATABASE_URL: 'postgres://statter:secret@db/statter' })
    ).toThrow(/DATABASE_URL has a placeholder password/);
    expect(() =>
      validateEnvironment({ ...goodEnv(), REDIS_URL: 'redis://:change-me@redis:6379' })
    ).toThrow(/REDIS_URL is a placeholder/);
  });

  it('checks the scheme and never prints the URL', () => {
    setMode('self-hosted');
    const url = 'mysql://u:hunter2-but-long@db:3306/statter';
    let message = '';
    try {
      validateEnvironment({ ...goodEnv(), DATABASE_URL: url, REDIS_URL: 'http://cache:6379' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('DATABASE_URL must start with postgres:// or postgresql://');
    expect(message).toContain('REDIS_URL must start with redis:// or rediss://');
    expect(message).not.toContain('hunter2');
  });

  it('accepts TLS URLs and %-encoded passwords', () => {
    setMode('self-hosted');
    expect(() =>
      validateEnvironment({
        ...goodEnv(),
        DATABASE_URL: 'postgresql://app:p%40ss%3Aw0rd%2F9x7q@db.example.com:5432/statter?sslmode=verify-full',
        REDIS_URL: 'rediss://default:Zk3%23qL9%40mP2v@cache.example.com:6380/0',
      })
    ).not.toThrow();
    expect(() =>
      validateEnvironment({ ...goodEnv(), DATABASE_URL: 'postgres://u:%E0%A4%A@db/statter' })
    ).toThrow(/broken %-escape/);
  });

  it('allows Redis without a password, or no REDIS_URL at all', () => {
    setMode('self-hosted');
    expect(() => validateEnvironment({ ...goodEnv(), REDIS_URL: 'redis://redis:6379' })).not.toThrow();
    const { REDIS_URL: _omitted, ...withoutRedis } = goodEnv();
    expect(() => validateEnvironment(withoutRedis)).not.toThrow();
  });
});
