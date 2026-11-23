import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ComponentStatus,
  MaintenanceWindowOrm,
  StatusPageComponentOrm,
  StatusPageIncidentOrm,
  StatusPageOrm,
} from '@statter/database';
import { isMaintenanceWindowActiveAt } from '@statter/utils';
import { IncidentService } from '../../incident/incident.service';
import { MaintenanceWindowService } from '../../maintenance-window/maintenance-window.service';
import { getStatusPageCapabilities } from '../../billing/helpers/get-status-page-capabilities';
import { getEffectivePlan } from '../../billing/helpers/get-effective-plan';
import { WorkspaceService } from '../../workspace/workspace.service';
import {
  deriveComponentStatus,
  impactToStatus,
  OVERALL_STATUS_LABEL,
  rollUpStatus,
  worstStatus,
} from '../helpers/component-status';
import { buildPublicStatusPageUrl } from '../helpers/build-public-url';
import {
  DailyUptimePoint,
  PublicComponent,
  PublicGroup,
  PublicIncident,
  PublicMaintenance,
  StatusPageSnapshot,
} from '../types';
import { StatusPageComponentService } from './status-page-component.service';
import { StatusPageIncidentService } from './status-page-incident.service';

/**
 * Assembles everything a public status page shows in one pass: component
 * statuses, uptime history, open incidents and announced maintenance.
 */
@Injectable()
export class StatusPageSnapshotService {
  constructor(
    private readonly componentService: StatusPageComponentService,
    private readonly incidentService: StatusPageIncidentService,
    private readonly monitorIncidentService: IncidentService,
    private readonly maintenanceWindowService: MaintenanceWindowService,
    private readonly workspaceService: WorkspaceService,
    private readonly configService: ConfigService
  ) {}

  async build(statusPage: StatusPageOrm): Promise<StatusPageSnapshot> {
    const now = new Date();
    const historyStart = new Date(now.getTime() - statusPage.historyDays * 86_400_000);

    const [groups, allComponents, activeIncidents, historyIncidents, workspace] = await Promise.all(
      [
        this.componentService.findGroupsByPageId(statusPage.id),
        this.componentService.findComponentsByPageId(statusPage.id),
        this.incidentService.findUnresolvedByPageId(statusPage.id),
        this.incidentService.findByPageIdSince(statusPage.id, historyStart),
        this.workspaceService.findById(statusPage.workspaceId),
      ]
    );

    const components = allComponents.filter((component) => component.isVisible);
    const monitorIds = [...new Set(components.map((c) => c.monitorId).filter(Boolean) as string[])];

    const [dailyUptime, maintenanceWindows] = await Promise.all([
      this.buildUptimeIndex(monitorIds, statusPage.historyDays),
      this.maintenanceWindowService.findPublishedForStatusPage(
        statusPage.workspaceId,
        monitorIds,
        now
      ),
    ]);

    const maintenanceByMonitor = this.indexActiveMaintenance(maintenanceWindows, now);
    const incidentStatusByComponent = this.indexIncidentImpact(activeIncidents);

    const publicComponents = components.map((component) =>
      this.toPublicComponent(component, {
        dailyUptime,
        maintenanceByMonitor,
        incidentStatusByComponent,
        showUptimePct: statusPage.showUptimePct,
      })
    );

    const overallStatus = rollUpStatus(publicComponents.map((component) => component.status));
    const capabilities = getStatusPageCapabilities(getEffectivePlan(workspace?.subscription));

    return {
      page: this.buildPageDescriptor(statusPage, capabilities),
      overallStatus,
      overallLabel: OVERALL_STATUS_LABEL[overallStatus],
      groups: this.buildGroups(groups, publicComponents),
      components: publicComponents,
      activeIncidents: activeIncidents.map(toPublicIncident),
      incidentHistory: historyIncidents.map(toPublicIncident),
      maintenance: maintenanceWindows.map((window) => toPublicMaintenance(window, now)),
      updatedAt: now,
    };
  }

  private buildPageDescriptor(
    statusPage: StatusPageOrm,
    capabilities: ReturnType<typeof getStatusPageCapabilities>
  ): StatusPageSnapshot['page'] {
    const url = buildPublicStatusPageUrl(
      statusPage,
      this.configService.get<string>('statusPage.publicBaseUrl') ?? 'http://localhost:3000'
    );

    // Branding fields are gated by plan on write, but a downgrade must not keep
    // serving Enterprise styling, so they are filtered on read as well.
    const channels = [
      capabilities.emailSubscribers ? 'email' : null,
      capabilities.slackSubscribers ? 'slack' : null,
      capabilities.telegramSubscribers ? 'telegram' : null,
    ].filter(Boolean) as string[];

    return {
      id: statusPage.id,
      name: statusPage.name,
      slug: statusPage.slug,
      headline: statusPage.headline,
      description: statusPage.description,
      logoUrl: capabilities.customLogo ? statusPage.logoUrl : null,
      faviconUrl: capabilities.customLogo ? statusPage.faviconUrl : null,
      brandColor: capabilities.customColors ? statusPage.brandColor : null,
      accentColor: capabilities.customColors ? statusPage.accentColor : null,
      layout: capabilities.layoutPresets ? statusPage.layout : 'simple',
      defaultTheme: statusPage.defaultTheme,
      themeToggleEnabled: capabilities.themeToggle && statusPage.themeToggleEnabled,
      customCss: capabilities.customCss ? statusPage.customCss : null,
      hideBranding: capabilities.hideBranding && statusPage.hideBranding,
      historyDays: Math.min(statusPage.historyDays, capabilities.maxHistoryDays),
      showUptimePct: statusPage.showUptimePct,
      showLatencyChart: statusPage.showLatencyChart,
      timezone: statusPage.timezone,
      supportUrl: statusPage.supportUrl,
      contactEmail: statusPage.contactEmail,
      subscriptionsEnabled: statusPage.subscriptionsEnabled && channels.length > 0,
      subscriberChannels: channels,
      rssUrl: capabilities.rssFeed ? `${url}/feed.rss` : null,
      url,
    };
  }

  /** monitorId → day-by-day uptime, ordered oldest to newest. */
  private async buildUptimeIndex(
    monitorIds: string[],
    days: number
  ): Promise<Map<string, DailyUptimePoint[]>> {
    const index = new Map<string, DailyUptimePoint[]>();
    if (!monitorIds.length) return index;

    const rows = await this.monitorIncidentService.getDailyUptimeForMonitors(monitorIds, days);

    for (const row of rows) {
      const daySeconds = Number(row.day_seconds);
      const downtimeSeconds = Number(row.downtime_seconds);

      const hasData = daySeconds > 0 && Number(row.observed_checks) > 0;
      const uptimePct =
        daySeconds > 0
          ? Math.max(0, Math.min(100, ((daySeconds - downtimeSeconds) / daySeconds) * 100))
          : 100;

      const point: DailyUptimePoint = {
        day: new Date(row.day).toISOString(),
        uptimePct: Number(uptimePct.toFixed(4)),
        downtimeSeconds,
        hasData,
      };

      const existing = index.get(row.monitor_id);
      if (existing) {
        existing.push(point);
      } else {
        index.set(row.monitor_id, [point]);
      }
    }

    return index;
  }

  /**
   * monitorId → true when a window covers it right now. Workspace-wide windows
   * (monitorId null) are recorded under a wildcard key.
   */
  private indexActiveMaintenance(
    windows: MaintenanceWindowOrm[],
    at: Date
  ): Map<string | null, boolean> {
    const index = new Map<string | null, boolean>();

    for (const window of windows) {
      if (!isMaintenanceWindowActiveAt(window, at)) continue;
      index.set(window.monitorId, true);
    }

    return index;
  }

  /** componentId → worst status implied by the incidents naming it. */
  private indexIncidentImpact(incidents: StatusPageIncidentOrm[]): Map<string, ComponentStatus> {
    const index = new Map<string, ComponentStatus>();

    for (const incident of incidents) {
      const status = impactToStatus(incident.impact);

      for (const component of incident.components ?? []) {
        const current = index.get(component.id) ?? ComponentStatus.OPERATIONAL;
        index.set(component.id, worstStatus(current, status));
      }
    }

    return index;
  }

  private toPublicComponent(
    component: StatusPageComponentOrm,
    context: {
      dailyUptime: Map<string, DailyUptimePoint[]>;
      maintenanceByMonitor: Map<string | null, boolean>;
      incidentStatusByComponent: Map<string, ComponentStatus>;
      showUptimePct: boolean;
    }
  ): PublicComponent {
    const history = component.monitorId ? (context.dailyUptime.get(component.monitorId) ?? []) : [];

    const isUnderMaintenance =
      context.maintenanceByMonitor.get(null) === true ||
      (component.monitorId != null &&
        context.maintenanceByMonitor.get(component.monitorId) === true);

    const status = deriveComponentStatus({
      monitor: component.monitor,
      isUnderMaintenance,
      incidentStatus:
        context.incidentStatusByComponent.get(component.id) ?? ComponentStatus.OPERATIONAL,
    });

    const showUptime = component.showUptime && context.showUptimePct;

    return {
      id: component.id,
      name: component.name,
      description: component.description,
      groupId: component.groupId,
      position: component.position,
      status,
      showUptime,
      uptimePct: showUptime ? averageUptime(history) : null,
      dailyUptime: showUptime ? history : [],
    };
  }

  /** A group reports the worst status among the components inside it. */
  private buildGroups(
    groups: Awaited<ReturnType<StatusPageComponentService['findGroupsByPageId']>>,
    components: PublicComponent[]
  ): PublicGroup[] {
    return groups.map((group) => ({
      id: group.id,
      name: group.name,
      description: group.description,
      position: group.position,
      collapsedByDefault: group.collapsedByDefault,
      status: rollUpStatus(components.filter((c) => c.groupId === group.id).map((c) => c.status)),
    }));
  }
}

const averageUptime = (history: DailyUptimePoint[]): number | null => {
  const withData = history.filter((point) => point.hasData);
  if (!withData.length) return null;

  const totalDowntime = withData.reduce((sum, point) => sum + point.downtimeSeconds, 0);
  const totalSeconds = withData.length * 86_400;

  return Number(
    Math.max(0, Math.min(100, ((totalSeconds - totalDowntime) / totalSeconds) * 100)).toFixed(3)
  );
};

const toPublicIncident = (incident: StatusPageIncidentOrm): PublicIncident => ({
  id: incident.id,
  title: incident.title,
  status: incident.status,
  impact: incident.impact,
  startedAt: incident.startedAt,
  resolvedAt: incident.resolvedAt,
  componentIds: (incident.components ?? []).map((component) => component.id),
  updates: [...(incident.updates ?? [])]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((update) => ({
      id: update.id,
      status: update.status,
      body: update.body,
      createdAt: update.createdAt,
    })),
});

const toPublicMaintenance = (window: MaintenanceWindowOrm, at: Date): PublicMaintenance => ({
  id: window.id,
  name: window.name,
  description: window.description ?? null,
  startsAt: window.startsAt,
  endsAt: window.endsAt,
  recurrence: window.recurrence,
  monitorId: window.monitorId,
  isActive: isMaintenanceWindowActiveAt(window, at),
});
