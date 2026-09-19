export type StatusPageVisibility = 'public' | 'password' | 'ip_restricted';

export type StatusPageLayout = 'simple' | 'cards' | 'compact';

export type StatusPageTheme = 'light' | 'dark' | 'system';

export type ComponentStatus =
  | 'operational'
  | 'under_maintenance'
  | 'degraded'
  | 'partial_outage'
  | 'major_outage'
  | 'unknown';

export type StatusPageIncidentStatus =
  | 'investigating'
  | 'identified'
  | 'monitoring'
  | 'resolved';

export type StatusPageIncidentImpact = 'none' | 'minor' | 'major' | 'critical';

export type StatusPageSubscriberChannel = 'email' | 'slack' | 'telegram';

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
