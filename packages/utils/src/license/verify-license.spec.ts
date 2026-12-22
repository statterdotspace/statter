import { verifyLicense } from './verify-license';
import { b64url, createKeyPair, makePayload, NOW, nowSec, signToken } from './license-test-utils';

describe('verifyLicense', () => {
  const pair = createKeyPair('k1');
  const keys = { k1: pair.publicKeyBase64 };
  const sign = (payload: unknown) => signToken('stl1', payload, pair.privateKey);

  it('accepts a valid token', () => {
    const result = verifyLicense(sign(makePayload()), NOW, keys);
    expect(result.status).toBe('valid');
  });

  it('accepts a raw 32-byte public key', () => {
    const raw = Buffer.from(pair.publicKeyBase64, 'base64').subarray(-32).toString('base64');
    expect(verifyLicense(sign(makePayload()), NOW, { k1: raw }).status).toBe('valid');
  });

  it('returns expired with payload for an expired token', () => {
    const token = sign(makePayload({ iat: nowSec - 200, exp: nowSec - 100 }));
    expect(verifyLicense(token, NOW, keys).status).toBe('expired');
  });

  it('rejects a tampered payload', () => {
    const [prefix, , sig] = sign(makePayload()).split('.');
    const forged = `${prefix}.${b64url(JSON.stringify(makePayload({ customerRef: 'evil' })))}.${sig}`;
    expect(verifyLicense(forged, NOW, keys)).toEqual({
      status: 'invalid',
      reason: 'bad_signature',
    });
  });

  it('rejects a tampered signature', () => {
    const [prefix, payload] = sign(makePayload()).split('.');
    const forged = `${prefix}.${payload}.${b64url(Buffer.alloc(64, 1))}`;
    expect(verifyLicense(forged, NOW, keys)).toEqual({
      status: 'invalid',
      reason: 'bad_signature',
    });
  });

  it('rejects a token signed by another key', () => {
    const other = createKeyPair('k1');
    const token = signToken('stl1', makePayload(), other.privateKey);
    expect(verifyLicense(token, NOW, keys)).toEqual({ status: 'invalid', reason: 'bad_signature' });
  });

  it('rejects an unknown kid', () => {
    const token = sign(makePayload({ kid: 'nope' }));
    expect(verifyLicense(token, NOW, keys)).toEqual({ status: 'invalid', reason: 'unknown_kid' });
    expect(verifyLicense(sign(makePayload({ kid: 'toString' })), NOW, keys)).toEqual({
      status: 'invalid',
      reason: 'unknown_kid',
    });
  });

  it.each(['', 'garbage', 'stl2.a.b', 'stl1.a', 'stl1.!!!.@@@', 'stl1.e30.', 'a.b.c.d'])(
    'treats %p as malformed',
    (token) => {
      expect(verifyLicense(token, NOW, keys)).toEqual({ status: 'invalid', reason: 'malformed' });
    }
  );

  it('treats non-JSON payload as malformed', () => {
    const token = `stl1.${b64url('not json')}.${b64url('sig')}`;
    expect(verifyLicense(token, NOW, keys)).toEqual({ status: 'invalid', reason: 'malformed' });
  });

  it('rejects unsupported version', () => {
    expect(verifyLicense(sign(makePayload({ v: 2 })), NOW, keys)).toEqual({
      status: 'invalid',
      reason: 'unsupported_version',
    });
  });

  it('ignores features this build does not know instead of rejecting the token', () => {
    const result = verifyLicense(
      sign(makePayload({ features: ['audit_log', 'teleport'] })),
      NOW,
      keys
    );
    expect(result).toMatchObject({ status: 'valid', payload: { features: ['audit_log'] } });
  });

  it.each([
    ['features not an array', { features: 'audit_log' }],
    ['exp <= iat', { iat: 100, exp: 100 }],
    ['wrong edition', { edition: 'community' }],
    ['non-numeric exp', { exp: '999' }],
    ['bad limits', { limits: { maxMonitors: -1 } }],
    ['missing lid', { lid: '' }],
  ])('rejects payload with %s', (_name, overrides) => {
    expect(verifyLicense(sign(makePayload(overrides)), NOW, keys)).toEqual({
      status: 'invalid',
      reason: 'malformed',
    });
  });
});
