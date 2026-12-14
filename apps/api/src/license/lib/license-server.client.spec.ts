import {
  attestationResponse,
  signAttestation,
  signLicense,
  trustTestKey,
  untrustTestKey,
} from '../testing/license-fixtures';
import { LicenseServerClient, LicenseServerError } from './license-server.client';

describe('LicenseServerClient', () => {
  const client = new LicenseServerClient();
  const request = { licenseKey: 'SECRET-KEY', instanceId: 'instance-1' };
  const fetchMock = jest.spyOn(global, 'fetch');

  beforeEach(() => trustTestKey());
  afterEach(() => {
    untrustTestKey();
    fetchMock.mockReset();
  });

  const failureOf = async (promise: Promise<unknown>) =>
    promise.then(
      () => null,
      (error: unknown) => error
    );

  it('posts only the key and instance id to the versioned endpoint', async () => {
    fetchMock.mockResolvedValue(attestationResponse(signAttestation()));

    const payload = await client.call('activate', request, 'lic-1');

    expect(payload.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/v1\/licenses\/activate$/);
    expect(JSON.parse(String(init?.body))).toEqual(request);
    expect(init?.signal).toBeDefined();
    expect(init?.redirect).toBe('error');
  });

  it('returns the renewed token', async () => {
    const renewedToken = signLicense();
    fetchMock.mockResolvedValue(attestationResponse(signAttestation({ renewedToken })));
    expect((await client.call('validate', request, 'lic-1')).renewedToken).toBe(renewedToken);
  });

  it.each(['revoked', 'expired', 'unknown', 'activation_limit_reached'] as const)(
    'maps a signed refusal (%s) to its code',
    async (reason) => {
      fetchMock.mockResolvedValue(attestationResponse(signAttestation({ ok: false, reason })));
      expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
        code: reason,
      });
    }
  );

  it('rejects an attestation with a bad signature', async () => {
    const [prefix, payload] = signAttestation().split('.');
    fetchMock.mockResolvedValue(attestationResponse(`${prefix}.${payload}.AAAA`));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });
  });

  it('rejects an attestation for another instance or license', async () => {
    fetchMock.mockResolvedValue(attestationResponse(signAttestation({ iid: 'other' })));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });
    fetchMock.mockResolvedValue(attestationResponse(signAttestation()));
    expect(await failureOf(client.call('validate', request, 'lic-2'))).toMatchObject({
      code: 'bad_response',
    });
  });

  it('rejects a stale attestation (replay)', async () => {
    fetchMock.mockResolvedValue(
      attestationResponse(signAttestation({ checkedAt: Math.floor(Date.now() / 1000) - 3600 }))
    );
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });
  });

  it('normalises transport and status failures', async () => {
    fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED'));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'network',
    });

    fetchMock.mockResolvedValue(attestationResponse('x', 429));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'rate_limited',
    });

    fetchMock.mockResolvedValue(attestationResponse('x', 400));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });

    fetchMock.mockResolvedValue(attestationResponse('x', 503));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'network',
    });
  });

  it('rejects a response that declares a body over the limit', async () => {
    fetchMock.mockResolvedValue(
      new Response('{}', { status: 200, headers: { 'content-length': String(1024 * 1024) } })
    );
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });
  });

  it('stops reading a body that grows past the limit', async () => {
    fetchMock.mockResolvedValue(new Response('a'.repeat(64 * 1024), { status: 200 }));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'bad_response',
    });
  });

  it('treats a refused redirect as a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    expect(await failureOf(client.call('validate', request, 'lic-1'))).toMatchObject({
      code: 'network',
    });
  });

  it('never puts the key in an error', async () => {
    fetchMock.mockRejectedValue(new Error(`failed for ${request.licenseKey}`));
    const error = await failureOf(client.call('validate', request, 'lic-1'));
    expect(error).toBeInstanceOf(LicenseServerError);
    expect(JSON.stringify(error) + (error as Error).message).not.toContain('SECRET-KEY');
  });
});
