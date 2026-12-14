import { getLicenseBanner } from './license-banner';
import type { LicenseState, LicenseStatus } from './types';

const NOW = new Date('2026-12-11T12:00:00Z');
const fmt = (value: string | null) => `<${value}>`;

const status = (state: LicenseState, overrides: Partial<LicenseStatus> = {}): LicenseStatus => ({
  edition: 'enterprise',
  state,
  features: [],
  fingerprint: null,
  expiresAt: null,
  lastValidatedAt: null,
  graceEndsAt: null,
  instanceId: 'i',
  lastValidationError: null,
  ...overrides,
});

const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('getLicenseBanner', () => {
  it('shows nothing without a status, with no license, or far from expiry', () => {
    expect(getLicenseBanner(undefined, fmt, NOW)).toBeNull();
    expect(getLicenseBanner(status('none'), fmt, NOW)).toBeNull();
    expect(getLicenseBanner(status('active'), fmt, NOW)).toBeNull();
    expect(getLicenseBanner(status('active', { expiresAt: inDays(60) }), fmt, NOW)).toBeNull();
  });

  it('warns during grace with the end date', () => {
    const banner = getLicenseBanner(status('grace', { graceEndsAt: 'G' }), fmt, NOW);
    expect(banner?.severity).toBe('warning');
    expect(banner?.description).toContain('<G>');
  });

  it.each(['expired', 'revoked', 'offline_expired', 'invalid'] as const)(
    '%s is an error',
    (state) => {
      expect(getLicenseBanner(status(state), fmt, NOW)?.severity).toBe('error');
    }
  );

  it('announces an upcoming end of an active license', () => {
    expect(getLicenseBanner(status('active', { expiresAt: inDays(10) }), fmt, NOW)?.severity).toBe(
      'info'
    );
    expect(getLicenseBanner(status('active', { expiresAt: inDays(2) }), fmt, NOW)?.severity).toBe(
      'warning'
    );
  });

  it('changes the dismiss key when the state changes', () => {
    const a = getLicenseBanner(status('expired'), fmt, NOW)?.dismissKey;
    const b = getLicenseBanner(status('revoked'), fmt, NOW)?.dismissKey;
    expect(a).not.toBe(b);
  });
});
