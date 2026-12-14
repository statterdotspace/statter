import { resolveEdition } from './resolve-edition';
import { LicenseFeature } from './license-feature';
import { createKeyPair, makePayload, NOW, nowSec, signToken } from './license-test-utils';

const DAY = 24 * 60 * 60 * 1000;

describe('resolveEdition', () => {
  const pair = createKeyPair('k1');
  const keys = { k1: pair.publicKeyBase64 };
  const token = signToken('stl1', makePayload(), pair.privateKey);
  const base = { token, lastValidatedAt: NOW, revokedAt: null, now: NOW, keys };
  const ago = (ms: number) => new Date(NOW.getTime() - ms);

  it('none without a token', () => {
    expect(resolveEdition({ ...base, token: null })).toMatchObject({
      edition: 'community',
      state: 'none',
      features: [],
    });
  });

  it('invalid for a bad token', () => {
    expect(resolveEdition({ ...base, token: 'junk' })).toMatchObject({
      edition: 'community',
      state: 'invalid',
    });
  });

  it('active when freshly validated, with features and limits from payload', () => {
    const state = resolveEdition(base);
    expect(state).toMatchObject({
      edition: 'enterprise',
      state: 'active',
      features: [LicenseFeature.AUDIT_LOG, LicenseFeature.SSO],
      limits: { maxMonitors: 100 },
      graceEndsAt: null,
    });
    expect(state.expiresAt).toEqual(new Date((nowSec + 86400 * 365) * 1000));
  });

  it('active at exactly 24h, grace just after', () => {
    expect(resolveEdition({ ...base, lastValidatedAt: ago(DAY) }).state).toBe('active');
    expect(resolveEdition({ ...base, lastValidatedAt: ago(DAY + 1) }).state).toBe('grace');
  });

  it('grace on day 13 and 14, offline_expired on day 15', () => {
    const at13 = resolveEdition({ ...base, lastValidatedAt: ago(13 * DAY) });
    expect(at13).toMatchObject({ edition: 'enterprise', state: 'grace' });
    expect(at13.graceEndsAt).toEqual(new Date(NOW.getTime() - 13 * DAY + 14 * DAY));
    expect(resolveEdition({ ...base, lastValidatedAt: ago(14 * DAY) }).state).toBe('grace');
    expect(resolveEdition({ ...base, lastValidatedAt: ago(15 * DAY) })).toMatchObject({
      edition: 'community',
      state: 'offline_expired',
    });
  });

  it('offline_expired when never validated', () => {
    expect(resolveEdition({ ...base, lastValidatedAt: null })).toMatchObject({
      edition: 'community',
      state: 'offline_expired',
    });
  });

  it('revoked', () => {
    expect(resolveEdition({ ...base, revokedAt: ago(1000) })).toMatchObject({
      edition: 'community',
      state: 'revoked',
      features: [],
    });
  });

  it('expired takes priority over grace', () => {
    const expired = signToken(
      'stl1',
      makePayload({ iat: nowSec - 1000, exp: nowSec - 10 }),
      pair.privateKey
    );
    expect(
      resolveEdition({ ...base, token: expired, lastValidatedAt: ago(DAY / 2) })
    ).toMatchObject({
      edition: 'community',
      state: 'expired',
    });
  });

  it('respects custom graceDays', () => {
    expect(resolveEdition({ ...base, lastValidatedAt: ago(4 * DAY), graceDays: 3 }).state).toBe(
      'offline_expired'
    );
  });
});
