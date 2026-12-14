import type { LicenseStatus } from './types';

export type LicenseBannerSeverity = 'info' | 'warning' | 'error';

export interface LicenseBanner {
  severity: LicenseBannerSeverity;
  title: string;
  description: string;
  actionLabel: string;
  /** Changes whenever the situation does, so a new state shows the banner again. */
  dismissKey: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const LICENSE_EXPIRY_NOTICE_DAYS = 14;
const LICENSE_EXPIRY_WARNING_DAYS = 3;
export const LICENSE_OFFLINE_LIMIT_DAYS = 14;

const ACTION_LABEL = 'Manage license';

/** Pure: `now` is injected so the result is testable. */
export const getLicenseBanner = (
  status: LicenseStatus | null | undefined,
  formatDate: (value: string | null) => string,
  now: Date = new Date()
): LicenseBanner | null => {
  if (!status) return null;

  const make = (
    severity: LicenseBannerSeverity,
    title: string,
    description: string
  ): LicenseBanner => ({
    severity,
    title,
    description,
    actionLabel: ACTION_LABEL,
    dismissKey: `${severity}:${status.state}:${status.expiresAt ?? ''}`,
  });

  switch (status.state) {
    case 'grace':
      return make(
        'warning',
        'Cannot reach the license server',
        `Enterprise features keep working until ${formatDate(status.graceEndsAt)}. After that this instance switches to Community.`
      );
    case 'expired':
      return make(
        'error',
        'Your license has expired',
        `It expired on ${formatDate(status.expiresAt)}. Enterprise features are paused and new Enterprise settings are blocked; existing data is kept.`
      );
    case 'revoked':
      return make(
        'error',
        'Your license was revoked',
        'Enterprise features are off. Contact support or activate a different license.'
      );
    case 'offline_expired':
      return make(
        'error',
        'License could not be confirmed',
        `The license server has not confirmed it for over ${LICENSE_OFFLINE_LIMIT_DAYS} days. Enterprise features are off until it is validated.`
      );
    case 'invalid':
      return make(
        'error',
        'Stored license is invalid',
        'It could not be read or verified. Check MONITOR_SECRETS_KEY and the license key.'
      );
    case 'active': {
      if (!status.expiresAt) return null;
      const msLeft = new Date(status.expiresAt).getTime() - now.getTime();
      if (Number.isNaN(msLeft) || msLeft <= 0 || msLeft > LICENSE_EXPIRY_NOTICE_DAYS * DAY_MS) {
        return null;
      }
      return make(
        msLeft <= LICENSE_EXPIRY_WARNING_DAYS * DAY_MS ? 'warning' : 'info',
        'Your license is about to expire',
        `Your license expires on ${formatDate(status.expiresAt)}. Renew it to keep Enterprise features.`
      );
    }
    default:
      return null;
  }
};
