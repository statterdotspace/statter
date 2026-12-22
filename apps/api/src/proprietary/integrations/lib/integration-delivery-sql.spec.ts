// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  buildClaimIntegrationDeliveriesSql,
  buildReviveIntegrationDeliverySql,
} from '@statter/database';

const squash = (sql: string) => sql.replace(/\s+/g, ' ').trim();

describe('buildClaimIntegrationDeliveriesSql', () => {
  const { sql, params } = buildClaimIntegrationDeliveriesSql(50, 300, 5);
  const text = squash(sql);

  it('passes limit, lock seconds and the per-connection cap as parameters', () => {
    expect(params).toEqual([50, 300, 5]);
    expect(text).toContain('LIMIT $1');
    expect(text).toContain('make_interval(secs => $2::int)');
    expect(text).toContain('ranked.position <= $3');
  });

  it('claims atomically and without waiting on rows another worker holds', () => {
    expect(text).toContain('FOR UPDATE OF d SKIP LOCKED');
    expect(text).toContain("SET status = 'in_flight'");
    expect(text).toContain('attempts = attempts + 1');
    expect(text).toContain('RETURNING id');
  });

  it('takes due pending rows and expired in-flight leases, of active connections only', () => {
    expect(text).toContain("c.status = 'active'");
    expect(text).toContain("due.status = 'pending' AND due.next_attempt_at <= now()");
    expect(text).toContain("due.status = 'in_flight' AND due.locked_until < now()");
  });

  it('shares the batch fairly between connections, oldest first', () => {
    expect(text).toContain('PARTITION BY due.connection_id');
    expect(text).toContain('ORDER BY due.next_attempt_at ASC, due.created_at ASC');
  });

  it('never interpolates values into the statement', () => {
    expect(squash(buildClaimIntegrationDeliveriesSql(1, 2, 3).sql)).toBe(text);
  });
});

describe('buildReviveIntegrationDeliverySql', () => {
  const payload = { body: 'b' };
  const { sql, params } = buildReviveIntegrationDeliverySql({
    workspaceId: 'ws-1',
    connectionId: 'conn-1',
    targetId: null,
    incidentId: 'inc-1',
    variant: 'create_issue',
    dedupeKey: 'key-1',
    payload,
  });
  const text = squash(sql);

  it('binds every value in column order, the payload as JSON', () => {
    expect(params).toEqual([
      'ws-1',
      'conn-1',
      null,
      'inc-1',
      'create_issue',
      'key-1',
      JSON.stringify(payload),
    ]);
    expect(text).toContain('VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)');
  });

  it('revives only finished deliveries and resets their progress', () => {
    expect(text).toContain('ON CONFLICT (dedupe_key) DO UPDATE');
    expect(text).toContain("WHERE integration_deliveries.status IN ('dead', 'succeeded')");
    expect(text).toContain("SET status = 'pending'");
    expect(text).toContain('attempts = 0');
    expect(text).toContain('external_ref = NULL');
    expect(text).toContain('completed_at = NULL');
  });
});
