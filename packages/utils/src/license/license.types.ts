import type { LicenseFeature } from './license-feature';

export interface LicenseLimits {
  maxMonitors?: number;
  maxMembers?: number;
  historyDays?: number;
}

export interface LicensePayload {
  v: 1;
  kid: string;
  lid: string;
  customerRef: string;
  edition: 'enterprise';
  features: LicenseFeature[];
  limits?: LicenseLimits;
  iat: number;
  exp: number;
}

export type LicenseInvalidReason =
  | 'malformed'
  | 'unsupported_version'
  | 'unknown_kid'
  | 'bad_signature';

export type LicenseVerifyResult =
  | { status: 'valid'; payload: LicensePayload }
  | { status: 'expired'; payload: LicensePayload }
  | { status: 'invalid'; reason: LicenseInvalidReason };

export type EditionName = 'community' | 'enterprise';

export type EditionStateName =
  | 'none'
  | 'invalid'
  | 'active'
  | 'grace'
  | 'offline_expired'
  | 'expired'
  | 'revoked';

export interface EditionState {
  edition: EditionName;
  state: EditionStateName;
  features: LicenseFeature[];
  expiresAt: Date | null;
  graceEndsAt: Date | null;
  limits?: LicenseLimits;
}
