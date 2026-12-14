import { decodeSignedToken, isRecord, verifySignature } from './signed-token';

export const ATTESTATION_TOKEN_PREFIX = 'sta1';

export interface LicenseRequest {
  licenseKey: string;
  instanceId: string;
}

export type AttestationReason = 'revoked' | 'expired' | 'unknown' | 'activation_limit_reached';

export interface AttestationPayload {
  lid: string;
  iid: string;
  ok: boolean;
  reason?: AttestationReason;
  /** Unix seconds. */
  checkedAt: number;
  renewedToken?: string;
}

export interface LicenseResponse {
  attestation: string;
}

export type AttestationVerifyResult =
  | { status: 'ok'; payload: AttestationPayload }
  | {
      status: 'invalid';
      reason: 'malformed' | 'bad_signature' | 'instance_mismatch' | 'license_mismatch' | 'stale';
    };

const REASONS: readonly string[] = ['revoked', 'expired', 'unknown', 'activation_limit_reached'];

function parseAttestation(raw: unknown): AttestationPayload | null {
  if (!isRecord(raw)) return null;
  const { lid, iid, ok, reason, checkedAt, renewedToken } = raw;
  if (typeof lid !== 'string' || typeof iid !== 'string' || typeof ok !== 'boolean') return null;
  if (typeof checkedAt !== 'number' || !Number.isFinite(checkedAt)) return null;
  if (reason !== undefined && (typeof reason !== 'string' || !REASONS.includes(reason))) {
    return null;
  }
  if (renewedToken !== undefined && typeof renewedToken !== 'string') return null;

  return {
    lid,
    iid,
    ok,
    ...(reason !== undefined ? { reason: reason as AttestationReason } : {}),
    checkedAt,
    ...(renewedToken !== undefined ? { renewedToken: renewedToken as string } : {}),
  };
}

export function verifyAttestation(
  token: string,
  keys: Record<string, string>,
  expect: { instanceId: string; lid?: string },
  now: Date,
  maxSkewSeconds = 600
): AttestationVerifyResult {
  const decoded = decodeSignedToken(token, ATTESTATION_TOKEN_PREFIX);
  if (!decoded) return { status: 'invalid', reason: 'malformed' };

  const signed = Object.values(keys).some((key) =>
    verifySignature(decoded.signingInput, decoded.signature, key)
  );
  if (!signed) return { status: 'invalid', reason: 'bad_signature' };

  const payload = parseAttestation(decoded.payload);
  if (!payload) return { status: 'invalid', reason: 'malformed' };
  if (payload.iid !== expect.instanceId) return { status: 'invalid', reason: 'instance_mismatch' };
  if (expect.lid !== undefined && payload.lid !== expect.lid) {
    return { status: 'invalid', reason: 'license_mismatch' };
  }
  if (Math.abs(now.getTime() / 1000 - payload.checkedAt) > maxSkewSeconds) {
    return { status: 'invalid', reason: 'stale' };
  }

  return { status: 'ok', payload };
}
