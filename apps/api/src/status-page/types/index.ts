import { ComponentStatus, StatusPageIncidentImpact } from '@statter/database';

/** One row of a reorder request: where a component ends up after a drag. */
export interface ComponentPlacement {
  id: string;
  groupId: string | null;
  position: number;
}

export interface GroupPlacement {
  id: string;
  position: number;
}

/** One day in a component's uptime bar. */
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
  status: string;
  body: string;
  createdAt: Date;
}

export interface PublicIncident {
  id: string;
  title: string;
  status: string;
  impact: StatusPageIncidentImpact;
  startedAt: Date;
  resolvedAt: Date | null;
  componentIds: string[];
  updates: PublicIncidentUpdate[];
}

export interface PublicMaintenance {
  id: string;
  name: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date | null;
  recurrence: string;
  monitorId: string | null;
  isActive: boolean;
}

/** Everything the public page renders, resolved in one round trip. */
export interface StatusPageSnapshot {
  page: {
    id: string;
    name: string;
    slug: string;
    headline: string | null;
    description: string | null;
    logoUrl: string | null;
    faviconUrl: string | null;
    brandColor: string | null;
    accentColor: string | null;
    layout: string;
    defaultTheme: string;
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
    subscriberChannels: string[];
    rssUrl: string | null;
    url: string;
  };
  overallStatus: ComponentStatus;
  overallLabel: string;
  groups: PublicGroup[];
  components: PublicComponent[];
  activeIncidents: PublicIncident[];
  incidentHistory: PublicIncident[];
  maintenance: PublicMaintenance[];
  updatedAt: Date;
}
