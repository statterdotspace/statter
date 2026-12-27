export enum WorkspaceMemberRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
}

export enum InvitationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  EXPIRED = 'expired',
}

export enum WorkspacePlan {
  FREE = 'free',
  PREMIUM = 'premium',
  BUSINESS = 'business',
  ENTERPRISE = 'enterprise',
}

/** Ascending plan order — used to answer "is this plan at least X?". */
export const WORKSPACE_PLAN_ORDER: WorkspacePlan[] = [
  WorkspacePlan.FREE,
  WorkspacePlan.PREMIUM,
  WorkspacePlan.BUSINESS,
  WorkspacePlan.ENTERPRISE,
];

export enum EnumUserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export enum EnumUserProvider {
  EMAIL = 'EMAIL',
  GOOGLE = 'GOOGLE',
  GITHUB = 'GITHUB',
  GITLAB = 'GITLAB',
}

export enum MonitorType {
  HTTP = 'http',
  HTTPS = 'https',
  TCP = 'tcp',
  PING = 'ping',
  DNS = 'dns',
  SSL = 'ssl',
  /**
   * Dead man's switch. An external job pings Statter when it succeeds; an
   * incident opens when the ping fails to arrive in time. The only push check
   * — scheduler/worker never touch it.
   */
  HEARTBEAT = 'heartbeat',
  POSTGRES = 'postgres',
  MYSQL = 'mysql',
  MONGODB = 'mongodb',
  REDIS = 'redis',
}

/**
 * Probe data centers live in the `@statter/utils` registry (`MONITOR_REGIONS`),
 * not in a Postgres enum: adding a city must not need a migration. The columns
 * are plain `varchar`, validated at the API edge with `isMonitorRegion`.
 */
export type { MonitorRegionId as MonitorRegion } from '@statter/utils';

export enum MonitorStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  DISABLED = 'disabled',
}

export enum CheckStatus {
  UP = 'up',
  DOWN = 'down',
  DEGRADED = 'degraded',
  TIMEOUT = 'timeout',
}

export enum IncidentStatus {
  OPEN = 'open',
  RESOLVED = 'resolved',
}

/**
 * How badly an incident hurts, and therefore how loudly it is allowed to be.
 * Severity drives routing, escalation and whether quiet hours are respected.
 */
export enum IncidentSeverity {
  SEV1 = 'sev1',
  SEV2 = 'sev2',
  SEV3 = 'sev3',
}

/** Ascending noisiness — used to answer "is this at least as severe as X?". */
export const INCIDENT_SEVERITY_ORDER: IncidentSeverity[] = [
  IncidentSeverity.SEV3,
  IncidentSeverity.SEV2,
  IncidentSeverity.SEV1,
];

/** What variant of failure opened the incident — availability is the classic one. */
export enum IncidentTrigger {
  AVAILABILITY = 'availability',
  LATENCY = 'latency',
  SSL = 'ssl',
}

/**
 * Entries on an incident's timeline. Detection, every notification, each
 * acknowledgement and the resolution — the post-mortem, written as it happens.
 */
export enum IncidentEventType {
  DETECTED = 'detected',
  NOTIFIED = 'notified',
  ESCALATED = 'escalated',
  ACKNOWLEDGED = 'acknowledged',
  ASSIGNED = 'assigned',
  COMMENTED = 'commented',
  NOTED = 'noted',
  SEVERITY_CHANGED = 'severity_changed',
  RESOLVED = 'resolved',
  EXTERNAL_ISSUE_LINKED = 'external_issue_linked',
  EXTERNAL_ISSUE_UPDATED = 'external_issue_updated',
  EXTERNAL_ISSUE_FAILED = 'external_issue_failed',
}

export enum NotificationChannel {
  EMAIL = 'email',
  TELEGRAM = 'telegram',
  SLACK = 'slack',
  DISCORD = 'discord',
  TEAMS = 'teams',
  GOOGLE_CHAT = 'google_chat',
  MATTERMOST = 'mattermost',
  ROCKETCHAT = 'rocketchat',
  ZULIP = 'zulip',
  WEBHOOK = 'webhook',
  SMS = 'sms',
  PAGERDUTY = 'pagerduty',
  OPSGENIE = 'opsgenie',
  SPLUNK_ONCALL = 'splunk_oncall',
  SQUADCAST = 'squadcast',
  ROOTLY = 'rootly',
}

/** Who an escalation tier reaches out to. */
export enum EscalationTargetVariant {
  /** A configured workspace notification channel. */
  NOTIFICATION = 'notification',
  /** Whoever the named rotation says is on call right now. */
  ON_CALL = 'on_call',
  /** Everyone in the workspace — the "wake the whole rotation" tier. */
  ALL_MEMBERS = 'all_members',
}

/** Shape of an on-call rotation. */
export enum OnCallRotationVariant {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  FOLLOW_THE_SUN = 'follow_the_sun',
}

/** TLS configuration score, same shape as the well-known public SSL tools. */
export enum SslGrade {
  A_PLUS = 'A+',
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
  F = 'F',
}

/** Deployment stage a monitor watches — one of the routing conditions. */
export enum MonitorEnvironment {
  PRODUCTION = 'production',
  STAGING = 'staging',
  DEVELOPMENT = 'development',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  TRIALING = 'trialing',
  PAST_DUE = 'past_due',
  PAUSED = 'paused',
  CANCELED = 'canceled',
}

/** Who is allowed to load a published status page. */
export enum StatusPageVisibility {
  PUBLIC = 'public',
  PASSWORD = 'password',
  IP_RESTRICTED = 'ip_restricted',
}

/** Lifecycle of a customer-owned domain pointed at a status page. */
export enum StatusPageDomainStatus {
  /** No custom domain configured. */
  NONE = 'none',
  /** Domain saved, DNS records handed to the customer, not yet seen. */
  PENDING = 'pending',
  /** A verification attempt found partial/incorrect records. */
  VERIFYING = 'verifying',
  /** DNS verified — the edge proxy may now issue a certificate. */
  ACTIVE = 'active',
  /** Repeated verification attempts failed. */
  FAILED = 'failed',
}

/** Visual preset applied to the public page. */
export enum StatusPageLayout {
  SIMPLE = 'simple',
  CARDS = 'cards',
  COMPACT = 'compact',
}

/** Theme the public page boots with. */
export enum StatusPageTheme {
  LIGHT = 'light',
  DARK = 'dark',
  SYSTEM = 'system',
}

/**
 * Aggregate state of a status page component, ordered from healthy to worst.
 * `UNDER_MAINTENANCE` deliberately outranks the outage states so a planned
 * window is never reported as an outage.
 */
export enum ComponentStatus {
  OPERATIONAL = 'operational',
  UNDER_MAINTENANCE = 'under_maintenance',
  DEGRADED = 'degraded',
  PARTIAL_OUTAGE = 'partial_outage',
  MAJOR_OUTAGE = 'major_outage',
  UNKNOWN = 'unknown',
}

/** Stage of a manually published (customer-facing) incident. */
export enum StatusPageIncidentStatus {
  INVESTIGATING = 'investigating',
  IDENTIFIED = 'identified',
  MONITORING = 'monitoring',
  RESOLVED = 'resolved',
}

/** How badly an incident affects customers — drives the page banner. */
export enum StatusPageIncidentImpact {
  NONE = 'none',
  MINOR = 'minor',
  MAJOR = 'major',
  CRITICAL = 'critical',
}

/** Delivery channels a visitor can subscribe through. */
export enum StatusPageSubscriberChannel {
  EMAIL = 'email',
  SLACK = 'slack',
  TELEGRAM = 'telegram',
}

/** Confirmation state of a subscriber — only CONFIRMED ones receive updates. */
export enum StatusPageSubscriberStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  UNSUBSCRIBED = 'unsubscribed',
}

export enum ApiKeyScope {
  MONITORS_READ = 'monitors:read',
  MONITORS_WRITE = 'monitors:write',
  CHECKS_READ = 'checks:read',
  INCIDENTS_READ = 'incidents:read',
  INCIDENTS_WRITE = 'incidents:write',
  ANALYTICS_READ = 'analytics:read',
  STATUS_PAGES_READ = 'status_pages:read',
  STATUS_PAGES_WRITE = 'status_pages:write',
  NOTIFICATIONS_READ = 'notifications:read',
  NOTIFICATIONS_WRITE = 'notifications:write',
  HEARTBEATS_WRITE = 'heartbeats:write',
}

export const API_KEY_SCOPE_VALUES: ApiKeyScope[] = Object.values(ApiKeyScope);

export enum IntegrationProvider {
  GITHUB = 'github',
  GITLAB = 'gitlab',
  JIRA = 'jira',
  LINEAR = 'linear',
}

export enum IntegrationConnectionStatus {
  ACTIVE = 'active',
  NEEDS_REAUTH = 'needs_reauth',
  PENDING_SETUP = 'pending_setup',
  SUSPENDED = 'suspended',
}

export enum IntegrationDeliveryVariant {
  CREATE_ISSUE = 'create_issue',
  ADD_COMMENT = 'add_comment',
  RESOLVE_ISSUE = 'resolve_issue',
}

export enum IntegrationDeliveryStatus {
  PENDING = 'pending',
  IN_FLIGHT = 'in_flight',
  SUCCEEDED = 'succeeded',
  DEAD = 'dead',
}

export enum IncidentExternalIssueOrigin {
  AUTO = 'auto',
  MANUAL = 'manual',
}

export enum AuditLogUserType {
  USER = 'user',
  API_KEY = 'api_key',
  SYSTEM = 'system',
  SSO = 'sso',
}
