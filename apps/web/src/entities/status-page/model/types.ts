export type StatusPageVisibility = 'public' | 'password' | 'ip_restricted';

export type StatusPageDomainStatus = 'none' | 'pending' | 'verifying' | 'active' | 'failed';

export type StatusPageLayout = 'simple' | 'cards' | 'compact';

export type StatusPageTheme = 'light' | 'dark' | 'system';

export type ComponentStatus =
  | 'operational'
  | 'under_maintenance'
  | 'degraded'
  | 'partial_outage'
  | 'major_outage'
  | 'unknown';

export type StatusPageIncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';

export type StatusPageIncidentImpact = 'none' | 'minor' | 'major' | 'critical';

export type StatusPageSubscriberChannel = 'email' | 'slack' | 'telegram';

export type StatusPageSubscriberStatus = 'pending' | 'confirmed' | 'unsubscribed';

export interface StatusPage {
  id: string;
  workspaceId: string;
  createdById: string | null;
  name: string;
  slug: string;
  headline: string | null;
  description: string | null;
  isPublished: boolean;

  customDomain: string | null;
  domainStatus: StatusPageDomainStatus;
  domainVerificationToken: string | null;
  domainVerifiedAt: string | null;
  domainLastCheckedAt: string | null;
  domainError: string | null;

  logoUrl: string | null;
  faviconUrl: string | null;
  brandColor: string | null;
  accentColor: string | null;
  layout: StatusPageLayout;
  defaultTheme: StatusPageTheme;
  themeToggleEnabled: boolean;
  customCss: string | null;
  hideBranding: boolean;

  visibility: StatusPageVisibility;
  hasPassword: boolean;
  ipAllowlist: string[] | null;

  historyDays: number;
  showUptimePct: boolean;
  showLatencyChart: boolean;
  timezone: string;
  supportUrl: string | null;
  contactEmail: string | null;
  subscriptionsEnabled: boolean;

  createdAt: string;
  updatedAt: string;
}

export interface StatusPageGroup {
  id: string;
  statusPageId: string;
  name: string;
  description: string | null;
  position: number;
  collapsedByDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StatusPageComponent {
  id: string;
  statusPageId: string;
  groupId: string | null;
  monitorId: string | null;
  name: string;
  description: string | null;
  position: number;
  showUptime: boolean;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StatusPageLayoutTree {
  groups: StatusPageGroup[];
  components: StatusPageComponent[];
}

export interface StatusPageIncidentUpdate {
  id: string;
  incidentId: string;
  createdById: string | null;
  status: StatusPageIncidentStatus;
  body: string;
  notifySubscribers: boolean;
  createdAt: string;
}

export interface StatusPageIncident {
  id: string;
  statusPageId: string;
  workspaceId: string;
  createdById: string | null;
  sourceIncidentId: string | null;
  title: string;
  status: StatusPageIncidentStatus;
  impact: StatusPageIncidentImpact;
  startedAt: string;
  resolvedAt: string | null;
  componentIds: string[];
  updates: StatusPageIncidentUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface StatusPageSubscriber {
  id: string;
  statusPageId: string;
  channel: StatusPageSubscriberChannel;
  target: string;
  status: StatusPageSubscriberStatus;
  componentIds: string[] | null;
  confirmedAt: string | null;
  createdAt: string;
}

export interface DnsInstruction {
  type: 'CNAME' | 'TXT';
  name: string;
  value: string;
  description: string;
}

export interface StatusPageDomainResponse {
  statusPage: StatusPage;
  instructions: DnsInstruction[] | null;
}

// --- payloads ---------------------------------------------------------------

export interface CreateStatusPagePayload {
  name: string;
  slug?: string;
  headline?: string;
  description?: string;
}

export interface UpdateStatusPagePayload {
  name?: string;
  slug?: string;
  headline?: string | null;
  description?: string | null;
  isPublished?: boolean;

  logoUrl?: string | null;
  faviconUrl?: string | null;
  brandColor?: string | null;
  accentColor?: string | null;
  layout?: StatusPageLayout;
  defaultTheme?: StatusPageTheme;
  themeToggleEnabled?: boolean;
  customCss?: string | null;
  hideBranding?: boolean;

  visibility?: StatusPageVisibility;
  password?: string | null;
  ipAllowlist?: string[] | null;

  historyDays?: number;
  showUptimePct?: boolean;
  showLatencyChart?: boolean;
  timezone?: string;
  supportUrl?: string | null;
  contactEmail?: string | null;
  subscriptionsEnabled?: boolean;
}

export interface CreateStatusPageComponentPayload {
  name: string;
  description?: string;
  monitorId?: string;
  groupId?: string;
  showUptime?: boolean;
  isVisible?: boolean;
}

export type UpdateStatusPageComponentPayload = Partial<{
  name: string;
  description: string | null;
  monitorId: string | null;
  groupId: string | null;
  showUptime: boolean;
  isVisible: boolean;
}>;

export interface CreateStatusPageGroupPayload {
  name: string;
  description?: string;
  collapsedByDefault?: boolean;
}

export type UpdateStatusPageGroupPayload = Partial<CreateStatusPageGroupPayload>;

export interface ReorderLayoutPayload {
  components?: Array<{ id: string; groupId: string | null; position: number }>;
  groups?: Array<{ id: string; position: number }>;
}

export interface CreateStatusPageIncidentPayload {
  title: string;
  status?: StatusPageIncidentStatus;
  impact?: StatusPageIncidentImpact;
  startedAt?: string;
  componentIds?: string[];
  body: string;
  notifySubscribers?: boolean;
  sourceIncidentId?: string;
}

export interface UpdateStatusPageIncidentPayload {
  title?: string;
  impact?: StatusPageIncidentImpact;
  startedAt?: string;
  componentIds?: string[];
}

export interface CreateIncidentUpdatePayload {
  status: StatusPageIncidentStatus;
  body: string;
  notifySubscribers?: boolean;
}

export interface StatusPagesListQuery {
  page?: number;
  perPage?: number;
  search?: string;
}

export interface StatusPageSubscribersListQuery {
  page?: number;
  perPage?: number;
  channel?: StatusPageSubscriberChannel;
  status?: StatusPageSubscriberStatus;
}

// --- public snapshot --------------------------------------------------------

export interface DailyUptimePoint {
  day: string;
  uptimePct: number;
  downtimeSeconds: number;
  hasData: boolean;
}

export interface PublicComponent {
  id: string;
  name: string;
  description: string | null;
  groupId: string | null;
  position: number;
  status: ComponentStatus;
  showUptime: boolean;
  uptimePct: number | null;
  dailyUptime: DailyUptimePoint[];
}

export interface PublicGroup {
  id: string;
  name: string;
  description: string | null;
  position: number;
  collapsedByDefault: boolean;
  status: ComponentStatus;
}

export interface PublicIncidentUpdate {
  id: string;
  status: StatusPageIncidentStatus;
  body: string;
  createdAt: string;
}

export interface PublicIncident {
  id: string;
  title: string;
  status: StatusPageIncidentStatus;
  impact: StatusPageIncidentImpact;
  startedAt: string;
  resolvedAt: string | null;
  componentIds: string[];
  updates: PublicIncidentUpdate[];
}

export interface PublicMaintenance {
  id: string;
  name: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  recurrence: string;
  monitorId: string | null;
  isActive: boolean;
}

export interface PublicStatusPageDescriptor {
  id: string;
  name: string;
  slug: string;
  headline: string | null;
  description: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  brandColor: string | null;
  accentColor: string | null;
  layout: StatusPageLayout;
  defaultTheme: StatusPageTheme;
  themeToggleEnabled: boolean;
  customCss: string | null;
  hideBranding: boolean;
  historyDays: number;
  showUptimePct: boolean;
  showLatencyChart: boolean;
  timezone: string;
  supportUrl: string | null;
  contactEmail: string | null;
  subscriptionsEnabled: boolean;
  subscriberChannels: StatusPageSubscriberChannel[];
  rssUrl: string | null;
  url: string;
}

export interface StatusPageSnapshot {
  page: PublicStatusPageDescriptor;
  overallStatus: ComponentStatus;
  overallLabel: string;
  groups: PublicGroup[];
  components: PublicComponent[];
  activeIncidents: PublicIncident[];
  incidentHistory: PublicIncident[];
  maintenance: PublicMaintenance[];
  updatedAt: string;
}

export interface StatusPageAccessInfo {
  name: string;
  visibility: StatusPageVisibility;
  logoUrl: string | null;
  brandColor: string | null;
  defaultTheme: StatusPageTheme;
}

export interface SubscribePayload {
  channel: StatusPageSubscriberChannel;
  target: string;
  componentIds?: string[];
}

export interface StatusPageIncidentsListQuery {
  page?: number;
  perPage?: number;
  search?: string;
  status?: StatusPageIncidentStatus | 'open';
  impact?: StatusPageIncidentImpact;
  sortBy?: 'startedAt' | 'updatedAt' | 'title';
  sortOrder?: 'ASC' | 'DESC';
  sourceIncidentId?: string;
}
