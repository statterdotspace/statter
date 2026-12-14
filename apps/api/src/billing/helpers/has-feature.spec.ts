import { WorkspacePlan } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { AUDIT_LOG_CAPABILITIES } from '../constants/audit-log-capabilities.constant';
import { INTEGRATION_CAPABILITIES } from '../constants/integration-capabilities.constant';
import { MULTI_REGION_CAPABILITIES } from '../constants/multi-region-capabilities.constant';
import { PLAN_LIMITS } from '../constants/limits.constants';
import { STATUS_PAGE_CAPABILITIES } from '../constants/status-page-capabilities.constant';
import { EntitlementTier } from '../types';
import { setEditionState } from '../../core/lib/edition-state';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { getAuditLogCapabilities } from './get-audit-log-capabilities';
import { getStatusPageCapabilities } from './get-status-page-capabilities';
import { hasFeature } from './has-feature';

const TIERS: EntitlementTier[] = ['community', ...Object.values(WorkspacePlan)];

const fromMatrix = (tier: EntitlementTier, feature: LicenseFeature): boolean | undefined => {
  switch (feature) {
    case LicenseFeature.AUDIT_LOG:
      return AUDIT_LOG_CAPABILITIES[tier].enabled;
    case LicenseFeature.MULTI_REGION:
      return MULTI_REGION_CAPABILITIES[tier].maxRegions > 1;
    case LicenseFeature.STATUS_PAGE_CUSTOM_DOMAIN:
      return STATUS_PAGE_CAPABILITIES[tier].customDomain;
    case LicenseFeature.STATUS_PAGE_WHITE_LABEL:
      return STATUS_PAGE_CAPABILITIES[tier].hideBranding;
    case LicenseFeature.EXTENDED_RETENTION:
      return PLAN_LIMITS[tier].historyDays > 30;
    case LicenseFeature.ISSUE_TRACKER_INTEGRATIONS:
      return INTEGRATION_CAPABILITIES[tier].maxConnections > 0;
    default:
      return undefined;
  }
};

describe('hasFeature', () => {
  it.each(Object.values(LicenseFeature))(
    'agrees with the capability matrices for %s',
    (feature) => {
      for (const tier of TIERS) {
        const expected = fromMatrix(tier, feature);
        if (expected !== undefined) expect(hasFeature(tier, feature)).toBe(expected);
      }
    }
  );

  it('gives community none of the licensed features', () => {
    for (const feature of Object.values(LicenseFeature)) {
      expect(hasFeature('community', feature)).toBe(false);
    }
  });

  it('gives the enterprise tier every licensed feature', () => {
    for (const feature of Object.values(LicenseFeature)) {
      expect(hasFeature(WorkspacePlan.ENTERPRISE, feature)).toBe(true);
    }
  });

  it('keeps escalation policies open on every cloud plan', () => {
    for (const plan of Object.values(WorkspacePlan)) {
      expect(hasFeature(plan, LicenseFeature.ESCALATION_POLICIES)).toBe(true);
    }
  });

  it('limits SSO to the enterprise tier', () => {
    expect(hasFeature(WorkspacePlan.BUSINESS, LicenseFeature.SSO)).toBe(false);
    expect(hasFeature(WorkspacePlan.ENTERPRISE, LicenseFeature.SSO)).toBe(true);
  });

  describe('self-hosted license features', () => {
    const mode = useDeploymentMode();
    beforeEach(() => mode.set('self-hosted'));
    afterEach(mode.restore);

    const licensed = (features: LicenseFeature[]) =>
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features,
        expiresAt: null,
        graceEndsAt: null,
      });

    it('grants only the features the token lists', () => {
      licensed([LicenseFeature.AUDIT_LOG, LicenseFeature.SSO]);
      for (const feature of Object.values(LicenseFeature)) {
        const listed = feature === LicenseFeature.AUDIT_LOG || feature === LicenseFeature.SSO;
        expect(hasFeature(WorkspacePlan.ENTERPRISE, feature)).toBe(listed);
      }
    });

    it('makes the capability getters respect the token too', () => {
      licensed([LicenseFeature.SSO]);
      expect(getAuditLogCapabilities(WorkspacePlan.ENTERPRISE).enabled).toBe(false);
      expect(getStatusPageCapabilities(WorkspacePlan.ENTERPRISE).hideBranding).toBe(false);

      licensed([LicenseFeature.AUDIT_LOG, LicenseFeature.STATUS_PAGE_WHITE_LABEL]);
      expect(getAuditLogCapabilities(WorkspacePlan.ENTERPRISE).enabled).toBe(true);
      expect(getStatusPageCapabilities(WorkspacePlan.ENTERPRISE).hideBranding).toBe(true);
    });

    it('does not restrict cloud Enterprise', () => {
      mode.set('cloud');
      licensed([]);
      expect(hasFeature(WorkspacePlan.ENTERPRISE, LicenseFeature.AUDIT_LOG)).toBe(true);
    });
  });
});
