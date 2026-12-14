import { setEditionState } from '../../core/lib/edition-state';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { entitlementMessage, limitMessage, requiresLicenseMessage } from './entitlement-message';

describe('entitlement messages', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  it('cloud returns the given text verbatim', () => {
    mode.set('cloud');
    expect(entitlementMessage('cloud text', 'self text')).toBe('cloud text');
    expect(requiresLicenseMessage('Audit logs are available on the Enterprise plan', 'audit logs')).toBe(
      'Audit logs are available on the Enterprise plan'
    );
    expect(limitMessage('Monitor limit reached for your current plan', 'monitors', 5)).toBe(
      'Monitor limit reached for your current plan'
    );
  });

  it('self-hosted community talks about the license', () => {
    mode.set('self-hosted');
    expect(entitlementMessage('cloud text', 'self text')).toBe('self text');
    expect(requiresLicenseMessage('x', 'audit logs')).toBe(
      'An Enterprise license is required for audit logs'
    );
    expect(limitMessage('x', 'monitors', 5)).toBe(
      'The Community edition allows up to 5 monitors; an Enterprise license raises this limit'
    );
  });

  it('self-hosted with a license does not blame the Community edition', () => {
    mode.set('self-hosted');
    setEditionState({
      edition: 'enterprise',
      state: 'active',
      features: [],
      expiresAt: null,
      graceEndsAt: null,
    });
    expect(limitMessage('x', 'monitors', 500)).toBe('Your license allows up to 500 monitors');
  });
});
