import type { EditionState } from './license.types';
import { LICENSE_PUBLIC_KEYS } from './public-keys';
import { verifyLicense } from './verify-license';

const DAY_MS = 24 * 60 * 60 * 1000;

export const LICENSE_GRACE_DAYS = 14;

export interface ResolveEditionInput {
  token: string | null;
  lastValidatedAt: Date | null;
  revokedAt: Date | null;
  now: Date;
  graceDays?: number;
  keys?: Record<string, string>;
}

const community = (state: EditionState['state'], expiresAt: Date | null = null): EditionState => ({
  edition: 'community',
  state,
  features: [],
  expiresAt,
  graceEndsAt: null,
});

export function resolveEdition({
  token,
  lastValidatedAt,
  revokedAt,
  now,
  graceDays = LICENSE_GRACE_DAYS,
  keys = LICENSE_PUBLIC_KEYS,
}: ResolveEditionInput): EditionState {
  if (!token) return community('none');

  const result = verifyLicense(token, now, keys);
  if (result.status === 'invalid') return community('invalid');

  const expiresAt = new Date(result.payload.exp * 1000);
  if (revokedAt) return community('revoked', expiresAt);
  if (result.status === 'expired') return community('expired', expiresAt);
  if (!lastValidatedAt) return community('offline_expired', expiresAt);

  const enterprise = (state: 'active' | 'grace', graceEndsAt: Date | null): EditionState => ({
    edition: 'enterprise',
    state,
    features: result.payload.features,
    expiresAt,
    graceEndsAt,
    ...(result.payload.limits ? { limits: result.payload.limits } : {}),
  });

  const age = now.getTime() - lastValidatedAt.getTime();
  if (age <= DAY_MS) return enterprise('active', null);

  const graceEndsAt = new Date(lastValidatedAt.getTime() + graceDays * DAY_MS);
  if (age <= graceDays * DAY_MS) return enterprise('grace', graceEndsAt);

  return community('offline_expired', expiresAt);
}
