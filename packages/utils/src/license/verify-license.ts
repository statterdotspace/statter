import { LicenseFeature } from './license-feature';
import type { LicenseLimits, LicensePayload, LicenseVerifyResult } from './license.types';
import { LICENSE_PUBLIC_KEYS } from './public-keys';
import { decodeSignedToken, isRecord, verifySignature } from './signed-token';

export const LICENSE_TOKEN_PREFIX = 'stl1';

const FEATURE_VALUES: readonly string[] = Object.values(LicenseFeature);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const isNonNegativeInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function parseLimits(value: unknown): LicenseLimits | null | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return null;
  const limits: LicenseLimits = {};
  for (const key of ['maxMonitors', 'maxMembers', 'historyDays'] as const) {
    const entry = value[key];
    if (entry === undefined) continue;
    if (!isNonNegativeInt(entry)) return null;
    limits[key] = entry;
  }
  return limits;
}

function parsePayload(raw: unknown): LicensePayload | null {
  if (!isRecord(raw)) return null;
  const { v, kid, lid, customerRef, edition, features, iat, exp } = raw;
  if (v !== 1 || edition !== 'enterprise') return null;
  if (!isNonEmptyString(kid) || !isNonEmptyString(lid) || !isNonEmptyString(customerRef)) {
    return null;
  }
  if (!Array.isArray(features)) return null;
  if (!features.every((f) => typeof f === 'string')) return null;
  if (!isNonNegativeInt(iat) || !isNonNegativeInt(exp) || exp <= iat) return null;
  const limits = parseLimits(raw['limits']);
  if (limits === null) return null;

  return {
    v,
    kid,
    lid,
    customerRef,
    edition,
    // Features this build does not know (a newer license server) are ignored, not fatal.
    features: (features as string[]).filter((f) => FEATURE_VALUES.includes(f)) as LicenseFeature[],
    ...(limits ? { limits } : {}),
    iat,
    exp,
  };
}

export function verifyLicense(
  token: string,
  now: Date,
  keys: Record<string, string> = LICENSE_PUBLIC_KEYS
): LicenseVerifyResult {
  const decoded = decodeSignedToken(token, LICENSE_TOKEN_PREFIX);
  if (!decoded || !isRecord(decoded.payload)) return { status: 'invalid', reason: 'malformed' };

  const { v, kid } = decoded.payload;
  if (v !== 1) {
    return {
      status: 'invalid',
      reason: typeof v === 'number' ? 'unsupported_version' : 'malformed',
    };
  }
  if (!isNonEmptyString(kid)) return { status: 'invalid', reason: 'malformed' };

  const publicKey = Object.prototype.hasOwnProperty.call(keys, kid) ? keys[kid] : undefined;
  if (!publicKey) return { status: 'invalid', reason: 'unknown_kid' };

  if (!verifySignature(decoded.signingInput, decoded.signature, publicKey)) {
    return { status: 'invalid', reason: 'bad_signature' };
  }

  const payload = parsePayload(decoded.payload);
  if (!payload) return { status: 'invalid', reason: 'malformed' };

  return Math.floor(now.getTime() / 1000) >= payload.exp
    ? { status: 'expired', payload }
    : { status: 'valid', payload };
}
