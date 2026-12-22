import { LicenseFeature } from './license-feature';
import { verifyAttestation } from './license-protocol';
import { resolveEdition } from './resolve-edition';
import { verifyLicense } from './verify-license';

/**
 * Cross-compatibility vector: the token and attestation below were produced by the
 * real signer of statter-license-server (`encodeLicenseToken` / `encodeAttestation`)
 * with a throwaway key, at the fixed time NOW. If this fails, the wire format of the
 * client and the server has diverged.
 */
const KEYS = { 'golden-1': 'MCowBQYDK2VwAyEACfLNKjsC8aXyfFEaXEPJXuw/005k9Rm8hUWGJ/3vkfU=' };
const TOKEN =
  'stl1.eyJ2IjoxLCJraWQiOiJnb2xkZW4tMSIsImxpZCI6IjBiOWYyYzFlLTVhM2QtNGU3Zi04YTYxLTNjMmQxZTBmOWE4YiIsImN1c3RvbWVyUmVmIjoiZ29sZGVuLWN1c3RvbWVyIiwiZWRpdGlvbiI6ImVudGVycHJpc2UiLCJmZWF0dXJlcyI6WyJhdWRpdF9sb2ciLCJzc28iLCJtdWx0aV9yZWdpb24iLCJleHRlbmRlZF9yZXRlbnRpb24iLCJzdGF0dXNfcGFnZV9jdXN0b21fZG9tYWluIiwic3RhdHVzX3BhZ2Vfd2hpdGVfbGFiZWwiLCJlc2NhbGF0aW9uX3BvbGljaWVzIiwiaXNzdWVfdHJhY2tlcl9pbnRlZ3JhdGlvbnMiXSwibGltaXRzIjp7Im1heE1vbml0b3JzIjoyNTAsIm1heE1lbWJlcnMiOjIwLCJoaXN0b3J5RGF5cyI6MzY1fSwiaWF0IjoxNzgwMzExNjAwLCJleHAiOjE4MTE4NTEyMDB9.Rfqg48AW80DMlWoWbLhaXHfVkAQQIBNcFpPuet8CPnSkg1oAbMQI_Pv27ZDUWUgh-jcfTJJypsspN9XErVl4Bg';
const ATTESTATION =
  'sta1.eyJsaWQiOiIwYjlmMmMxZS01YTNkLTRlN2YtOGE2MS0zYzJkMWUwZjlhOGIiLCJpaWQiOiJnb2xkZW4taW5zdGFuY2UtMSIsIm9rIjp0cnVlLCJjaGVja2VkQXQiOjE3ODAzMTUyMDB9.g2_oYYLqqrMWUVuI688OLVM6gUnHnhgpOnsnMjZjLJVqWYXWRpDJYKYu_A4oxaZAcwLJG6P-6p3G0O1QXCkGBg';
const NOW = new Date('2026-06-01T12:00:00Z');
const LID = '0b9f2c1e-5a3d-4e7f-8a61-3c2d1e0f9a8b';

describe('license golden vector (from the license server)', () => {
  it('verifies the token', () => {
    const result = verifyLicense(TOKEN, NOW, KEYS);
    expect(result.status).toBe('valid');
    expect(result.status === 'valid' && result.payload).toMatchObject({
      lid: LID,
      kid: 'golden-1',
      customerRef: 'golden-customer',
      edition: 'enterprise',
      features: Object.values(LicenseFeature),
      limits: { maxMonitors: 250, maxMembers: 20, historyDays: 365 },
    });
  });

  it('verifies the attestation', () => {
    expect(
      verifyAttestation(ATTESTATION, KEYS, { instanceId: 'golden-instance-1', lid: LID }, NOW)
    ).toMatchObject({
      status: 'ok',
      payload: { lid: LID, iid: 'golden-instance-1', ok: true },
    });
  });

  it('rejects the attestation for another instance', () => {
    expect(verifyAttestation(ATTESTATION, KEYS, { instanceId: 'other' }, NOW)).toEqual({
      status: 'invalid',
      reason: 'instance_mismatch',
    });
  });

  it('resolves to an active enterprise edition', () => {
    expect(
      resolveEdition({ token: TOKEN, lastValidatedAt: NOW, revokedAt: null, now: NOW, keys: KEYS })
    ).toMatchObject({
      edition: 'enterprise',
      state: 'active',
      limits: { maxMonitors: 250 },
    });
  });
});
