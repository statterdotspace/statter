import { Injectable } from '@nestjs/common';
import {
  AttestationPayload,
  LICENSE_PUBLIC_KEYS,
  LICENSE_SERVER_URL,
  LicenseRequest,
  verifyAttestation,
} from '@statter/utils';

export type LicenseServerAction = 'activate' | 'validate' | 'deactivate';

export type LicenseServerErrorCode =
  | 'network'
  | 'rate_limited'
  | 'bad_response'
  | 'revoked'
  | 'expired'
  | 'unknown'
  | 'activation_limit_reached';

const REQUEST_TIMEOUT_MS = 10_000;
/** An attestation is a few hundred bytes; anything bigger is not from our server. */
const MAX_RESPONSE_BYTES = 16 * 1024;

/** Carries a code only: never the request, so the license key cannot leak through it. */
export class LicenseServerError extends Error {
  constructor(readonly code: LicenseServerErrorCode) {
    super(`License server error: ${code}`);
    this.name = 'LicenseServerError';
  }
}

const readLimitedText = async (response: Response, maxBytes: number): Promise<string> => {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error('response too large');

  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('response too large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
};

@Injectable()
export class LicenseServerClient {
  /** Throws for every failure, including a signed refusal; `expectedLid` pins the attestation to the license that was sent. */
  async call(
    action: LicenseServerAction,
    request: LicenseRequest,
    expectedLid: string
  ): Promise<AttestationPayload> {
    let response: Response;
    try {
      response = await fetch(`${LICENSE_SERVER_URL}/v1/licenses/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ licenseKey: request.licenseKey, instanceId: request.instanceId }),
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new LicenseServerError('network');
    }

    if (response.status === 429) throw new LicenseServerError('rate_limited');
    if (response.status === 400) throw new LicenseServerError('bad_response');
    if (!response.ok) throw new LicenseServerError('network');

    let attestation: unknown;
    try {
      const body = await readLimitedText(response, MAX_RESPONSE_BYTES);
      attestation = (JSON.parse(body) as { attestation?: unknown } | null)?.attestation;
    } catch {
      throw new LicenseServerError('bad_response');
    }
    if (typeof attestation !== 'string') throw new LicenseServerError('bad_response');

    const verified = verifyAttestation(
      attestation,
      LICENSE_PUBLIC_KEYS,
      { instanceId: request.instanceId, lid: expectedLid },
      new Date()
    );
    if (verified.status !== 'ok') throw new LicenseServerError('bad_response');

    if (!verified.payload.ok) throw new LicenseServerError(verified.payload.reason ?? 'unknown');
    return verified.payload;
  }
}
