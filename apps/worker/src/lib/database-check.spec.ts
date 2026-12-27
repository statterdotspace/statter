import { describe, expect, it } from '@jest/globals';
import { CheckJobPayload } from '@statter/utils';
import { runDatabaseCheck, sanitizeErrorMessage } from './database-check';

const job = (overrides: Partial<CheckJobPayload> = {}): CheckJobPayload => ({
  jobId: 'job-1',
  monitorId: 'monitor-1',
  workspaceId: 'workspace-1',
  type: 'postgres',
  region: 'stockholm',
  timeoutMs: 1_000,
  degradedThresholdMs: null,
  config: { host: '127.0.0.1', port: 5432, password: 's3cret' },
  queuedAt: new Date().toISOString(),
  ...overrides,
});

describe('runDatabaseCheck', () => {
  it('reports up when the probe succeeds', async () => {
    const result = await runDatabaseCheck(job(), 'Postgres', true, async () => undefined);

    expect(result.status).toBe('up');
    expect(result.errorMessage).toBeNull();
  });

  it('hands the probe the vetted address and keeps the hostname for TLS', async () => {
    let seen: { address: string; servername: string | undefined } | null = null;
    await runDatabaseCheck(
      job({ config: { host: '127.0.0.1', port: 5432 } }),
      'Postgres',
      true,
      async ({ address, servername }) => {
        seen = { address, servername };
      }
    );

    expect(seen).toEqual({ address: '127.0.0.1', servername: undefined });
  });

  it('refuses private targets without calling the probe', async () => {
    let called = false;
    const result = await runDatabaseCheck(job(), 'Postgres', false, async () => {
      called = true;
    });

    expect(called).toBe(false);
    expect(result.status).toBe('down');
    expect(result.errorMessage).toMatch(/private or reserved/);
  });

  it('reports a probe failure as down, without the password', async () => {
    const result = await runDatabaseCheck(job(), 'Postgres', true, async () => {
      throw new Error('password authentication failed for "s3cret"');
    });

    expect(result.status).toBe('down');
    expect(result.errorMessage).toBe('Postgres: password authentication failed for "***"');
  });

  it('reports a hung probe as timeout', async () => {
    const result = await runDatabaseCheck(
      job({ timeoutMs: 50 }),
      'Postgres',
      true,
      () => new Promise(() => undefined)
    );

    expect(result.status).toBe('timeout');
  });

  it('reports degraded above the latency threshold', async () => {
    const result = await runDatabaseCheck(
      job({ degradedThresholdMs: 0 }),
      'Postgres',
      true,
      () => new Promise((resolve) => setTimeout(resolve, 5))
    );

    expect(result.status).toBe('degraded');
  });

  it('says so when the scheduler could not decrypt the password', async () => {
    const result = await runDatabaseCheck(
      job({ config: { host: '127.0.0.1', port: 5432, passwordUnreadable: true } }),
      'Postgres',
      true,
      async () => undefined
    );

    expect(result.status).toBe('down');
    expect(result.errorMessage).toMatch(/could not be decrypted/);
  });

  it('reports missing host/port config', async () => {
    const result = await runDatabaseCheck(
      job({ config: {} }),
      'Redis',
      true,
      async () => undefined
    );

    expect(result.status).toBe('down');
    expect(result.errorMessage).toBe('Redis monitor missing host/port config');
  });
});

describe('sanitizeErrorMessage', () => {
  it('masks credentials in connection strings', () => {
    expect(sanitizeErrorMessage('failed mongodb://admin:hunter2@db:27017', undefined)).toBe(
      'failed mongodb://admin:***@db:27017'
    );
  });
});
