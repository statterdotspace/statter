export enum LicenseFeature {
  AUDIT_LOG = 'audit_log',
  SSO = 'sso',
  MULTI_REGION = 'multi_region',
  EXTENDED_RETENTION = 'extended_retention',
  STATUS_PAGE_CUSTOM_DOMAIN = 'status_page_custom_domain',
  STATUS_PAGE_WHITE_LABEL = 'status_page_white_label',
  ESCALATION_POLICIES = 'escalation_policies',
  ISSUE_TRACKER_INTEGRATIONS = 'issue_tracker_integrations',
}

export const ENTERPRISE_FEATURES: readonly LicenseFeature[] = Object.values(LicenseFeature);
