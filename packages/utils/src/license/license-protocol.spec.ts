import { verifyAttestation } from './license-protocol';
import { createKeyPair, NOW, nowSec, signToken } from './license-test-utils';

describe('verifyAttestation', () => {
  const pair = createKeyPair('k1');
  const keys = { k1: pair.publicKeyBase64 };
  const payload = { lid: 'lic-1', iid: 'inst-1', ok: true, checkedAt: nowSec };
  const sign = (p: unknown) => signToken('sta1', p, pair.privateKey);
  const expectInst = { instanceId: 'inst-1', lid: 'lic-1' };

  it('accepts a valid attestation', () => {
    expect(verifyAttestation(sign(payload), keys, expectInst, NOW)).toEqual({
      status: 'ok',
      payload,
    });
  });

  it('accepts without lid expectation and with a rejection reason', () => {
    const rejected = { ...payload, ok: false, reason: 'revoked' };
    expect(verifyAttestation(sign(rejected), keys, { instanceId: 'inst-1' }, NOW).status).toBe(
      'ok'
    );
  });

  it('rejects another instance id', () => {
    expect(verifyAttestation(sign(payload), keys, { instanceId: 'other' }, NOW)).toEqual({
      status: 'invalid',
      reason: 'instance_mismatch',
    });
  });

  it('rejects another license id', () => {
    expect(verifyAttestation(sign(payload), keys, { ...expectInst, lid: 'x' }, NOW)).toEqual({
      status: 'invalid',
      reason: 'license_mismatch',
    });
  });

  it('rejects stale checkedAt (and respects maxSkewSeconds)', () => {
    const old = sign({ ...payload, checkedAt: nowSec - 601 });
    expect(verifyAttestation(old, keys, expectInst, NOW)).toEqual({
      status: 'invalid',
      reason: 'stale',
    });
    expect(verifyAttestation(old, keys, expectInst, NOW, 700).status).toBe('ok');
  });

  it('rejects forged tokens', () => {
    const other = createKeyPair('k1');
    const forged = signToken('sta1', payload, other.privateKey);
    expect(verifyAttestation(forged, keys, expectInst, NOW)).toEqual({
      status: 'invalid',
      reason: 'bad_signature',
    });
  });

  it('rejects malformed tokens and payloads', () => {
    expect(verifyAttestation('junk', keys, expectInst, NOW).status).toBe('invalid');
    expect(verifyAttestation(sign({ ...payload, ok: 'yes' }), keys, expectInst, NOW)).toEqual({
      status: 'invalid',
      reason: 'malformed',
    });
  });

  it('does not accept a license token as attestation', () => {
    expect(
      verifyAttestation(signToken('stl1', payload, pair.privateKey), keys, expectInst, NOW)
    ).toEqual({ status: 'invalid', reason: 'malformed' });
  });
});
