export type LicenseEdition = 'community' | 'enterprise';

export type LicenseState =
  | 'none'
  | 'invalid'
  | 'active'
  | 'grace'
  | 'offline_expired'
  | 'expired'
  | 'revoked';

/** `GET /license/status`. The license key itself is never returned, only its fingerprint. */
export interface LicenseStatus {
  edition: LicenseEdition;
  state: LicenseState;
  features: string[];
  fingerprint: string | null;
  expiresAt: string | null;
  lastValidatedAt: string | null;
  graceEndsAt: string | null;
  instanceId: string;
  lastValidationError: string | null;
}

export interface ActivateLicensePayload {
  licenseKey: string;
  code: string;
}

export interface DeactivateLicensePayload {
  code: string;
}

export const LICENSE_STATE_LABELS: Record<LicenseState, string> = {
  none: 'No license',
  invalid: 'Invalid license',
  active: 'Active',
  grace: 'Active (offline grace period)',
  offline_expired: 'Needs validation',
  expired: 'Expired',
  revoked: 'Revoked',
};

export const LICENSE_STATE_DESCRIPTIONS: Record<LicenseState, string> = {
  none: 'This instance runs the Community edition. Activate a license to unlock Enterprise features.',
  invalid: 'The stored license could not be verified. Activate a valid license key.',
  active: 'Enterprise features are unlocked.',
  grace:
    'The license server could not be reached recently. Enterprise features stay on until the grace period ends — restore the connection to keep them.',
  offline_expired:
    'The license has not been confirmed with the license server for too long, so Enterprise features are off. Check the connection and validate again.',
  expired:
    'The license has expired and Enterprise features are off. Renew your license and activate the new key.',
  revoked:
    'The license was revoked and Enterprise features are off. Contact support or activate a different license.',
};

export const LICENSE_WARNING_STATES: readonly LicenseState[] = [
  'invalid',
  'grace',
  'offline_expired',
  'expired',
  'revoked',
];

export const LICENSE_FEATURE_LABELS: Record<string, string> = {
  audit_log: 'Audit log',
  sso: 'Single sign-on',
  multi_region: 'Multi-region monitoring',
  extended_retention: 'Extended history retention',
  status_page_custom_domain: 'Custom status page domains',
  status_page_white_label: 'White-label status pages',
  escalation_policies: 'Escalation policies and on-call',
  issue_tracker_integrations: 'Issue tracker integrations',
};
