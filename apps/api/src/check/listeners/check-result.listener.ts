import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter';
import {
  CheckStatus,
  IncidentEventType,
  IncidentOrm,
  IncidentSeverity,
  IncidentTrigger,
  MonitorOrm,
  MonitorRegion,
} from '@statter/database';
import { resolveRequiredRegionConfirmations } from '@statter/utils';
import {
  EscalationPlan,
  EscalationPlannerService,
} from '../../notifications/services/escalation-planner.service';
import { NotificationRuleService } from '../../notifications/services/notification-rule.service';
import { getRoutedEscalationPolicyId } from '../../notifications/helpers/match-rule';
import { TagService } from '../../tag/tag.service';
import { IncidentEventService } from '../../incident/incident-event.service';
import { IncidentService } from '../../incident/incident.service';
import { classifyIncidentSeverity } from '../../incident/helpers/classify-severity';
import {
  INCIDENT_OPENED_EVENT,
  INCIDENT_RESOLVED_EVENT,
  IncidentOpenedEvent,
  IncidentResolvedEvent,
} from '../../incident/events/incident-lifecycle.events';
import { MaintenanceWindowService } from '../../maintenance-window/maintenance-window.service';
import { MonitorRegionStateService } from '../../monitor/monitor-region-state.service';
import { WorkspaceService } from '../../workspace/workspace.service';
import {
  applyResultToRegionState,
  evaluateRegionConsensus,
  RegionConsensus,
} from '../helpers/region-consensus';
import { CheckGateway } from '../check.gateway';
import {
  CHECK_RESULT_INGESTED_EVENT,
  CheckResultIngestedEvent,
} from '../events/check-result-ingested.event';

@Injectable()
export class CheckResultListener {
  private readonly logger = new Logger(CheckResultListener.name);

  constructor(
    private readonly checkGateway: CheckGateway,
    private readonly incidentService: IncidentService,
    private readonly incidentEventService: IncidentEventService,
    private readonly escalationPlanner: EscalationPlannerService,
    private readonly notificationRuleService: NotificationRuleService,
    private readonly maintenanceWindowService: MaintenanceWindowService,
    private readonly regionStateService: MonitorRegionStateService,
    private readonly workspaceService: WorkspaceService,
    private readonly eventEmitter: EventEmitter2,
    private readonly tagService: TagService
  ) {}

  @OnEvent(CHECK_RESULT_INGESTED_EVENT)
  async handleCheckResultIngested(event: CheckResultIngestedEvent): Promise<void> {
    this.checkGateway.emitCheckResult({
      workspaceId: event.workspaceId,
      monitorId: event.monitorId,
      check: event.check,
      monitor: event.monitor,
    });

    await this.evaluateAvailability(event);
    await this.evaluateLatencyBudget(event);
  }

  /**
   * Availability, decided by agreement between regions.
   *
   * A result updates the streak of the region it came from, and nothing else.
   * An incident opens only once enough regions — each after its own
   * `failure_threshold` — are voting "down", and closes symmetrically once too
   * few are: a region stops voting down after its own `recovery_threshold`
   * successes. With a single region that is exactly the old behaviour.
   */
  private async evaluateAvailability(event: CheckResultIngestedEvent): Promise<void> {
    const { monitorEntity, check } = event;
    const isUp = check.status === CheckStatus.UP;
    const failureThreshold = monitorEntity.failureThreshold ?? 3;

    // Monitor-level counters stay a record of the raw result stream; the
    // decision below is made from the per-region streaks only.
    await this.incidentService.updateConsecutiveCounters(monitorEntity.id, isUp);

    const consensus = await this.updateRegionConsensus(event);

    if (await this.incidentService.hasActiveIncidentInParentChain(monitorEntity.id)) {
      this.logger.log(
        `Monitor ${monitorEntity.id} is suppressed while a parent monitor incident is active.`
      );
      return;
    }

    const shouldOpen =
      !isUp &&
      // A degraded check is the latency path's business, not availability's.
      check.status !== CheckStatus.DEGRADED &&
      !monitorEntity.activeIncidentId &&
      consensus.isConfirmedDown;

    if (shouldOpen) {
      const activeWindow = await this.maintenanceWindowService.findActiveForMonitor(
        event.workspaceId,
        monitorEntity.id,
        check.checkedAt
      );

      if (activeWindow) {
        this.logger.log(
          `Incident suppressed for monitor=${monitorEntity.id} — maintenance window=${activeWindow.id} ("${activeWindow.name}")`
        );
      } else {
        // The incident is only confirmed once the regions agree, but downtime
        // really began at the first failure — start from the earliest failure
        // any confirming region recorded, falling back to the threshold-based
        // estimate so the reported downtime is never understated.
        const backdatedStart =
          consensus.downSince ??
          new Date(
            check.checkedAt.getTime() -
              (failureThreshold - 1) * (monitorEntity.intervalSeconds ?? 60) * 1000
          );

        await this.openIncident({
          monitor: monitorEntity,
          workspaceId: event.workspaceId,
          cause: check.status,
          trigger: IncidentTrigger.AVAILABILITY,
          startedAt: backdatedStart,
          affectedRegions: consensus.downRegions,
          summary: this.describeOutage(monitorEntity, check, consensus),
        });
      }
    }

    if (isUp && monitorEntity.activeIncidentId && !consensus.isConfirmedDown) {
      await this.resolveIncident(monitorEntity, event.workspaceId, monitorEntity.activeIncidentId);
    }
  }

  /**
   * Moves the reporting region's streak and re-counts the votes. Every result
   * touches exactly one region's row, so results arriving from several regions
   * at the same time simply update different rows.
   */
  private async updateRegionConsensus(event: CheckResultIngestedEvent): Promise<RegionConsensus> {
    const { monitorEntity, check } = event;
    const region = check.region;

    const previous = await this.regionStateService.findOneByMonitorAndRegion(
      monitorEntity.id,
      region
    );

    await this.regionStateService.upsertState(
      monitorEntity.id,
      region,
      applyResultToRegionState({
        previous,
        status: check.status,
        checkedAt: check.checkedAt,
        latencyMs: check.latencyMs ?? null,
        failureThreshold: monitorEntity.failureThreshold ?? 3,
        recoveryThreshold: monitorEntity.recoveryThreshold ?? 3,
      })
    );

    const states = await this.regionStateService.findByMonitorId(monitorEntity.id);
    const workspace = await this.workspaceService.findById(event.workspaceId);
    const regionCount = new Set(monitorEntity.regions ?? []).size;

    return evaluateRegionConsensus({
      monitor: monitorEntity,
      states,
      required: resolveRequiredRegionConfirmations(
        workspace?.alertingSettings?.requiredRegionConfirmations ?? null,
        regionCount
      ),
    });
  }

  /** "api is down (confirmed by eu, us)" — the regions belong in the timeline. */
  private describeOutage(
    monitor: MonitorOrm,
    check: CheckResultIngestedEvent['check'],
    consensus: RegionConsensus
  ): string {
    const base = check.errorMessage ?? `${monitor.name} is ${check.status}`;

    return consensus.downRegions.length > 0
      ? `${base} (confirmed by ${consensus.downRegions.join(', ')})`
      : base;
  }

  /**
   * Slow is the new down. A service answering in four seconds is broken even
   * when it never returns an error, so a broken budget opens an incident and
   * notifies exactly as a hard failure would.
   */
  private async evaluateLatencyBudget(event: CheckResultIngestedEvent): Promise<void> {
    const { monitorEntity, check } = event;
    const budget = monitorEntity.latencyBudget;

    if (!budget?.enabled || check.latencyMs === null) return;
    // Availability failures are already someone else's incident.
    if (check.status === CheckStatus.DOWN || check.status === CheckStatus.TIMEOUT) return;

    const isBreaching = check.latencyMs > budget.thresholdMs;
    const breaches = await this.incidentService.updateLatencyBreachCounter(
      monitorEntity.id,
      isBreaching
    );

    if (await this.incidentService.hasActiveIncidentInParentChain(monitorEntity.id)) {
      return;
    }

    if (!isBreaching || monitorEntity.activeIncidentId) return;
    if (breaches < budget.forConsecutiveChecks) return;

    const activeWindow = await this.maintenanceWindowService.findActiveForMonitor(
      event.workspaceId,
      monitorEntity.id,
      check.checkedAt
    );
    if (activeWindow) return;

    await this.openIncident({
      monitor: monitorEntity,
      workspaceId: event.workspaceId,
      cause: CheckStatus.DEGRADED,
      trigger: IncidentTrigger.LATENCY,
      startedAt: check.checkedAt,
      summary:
        `Latency budget broken: p${budget.percentile} ceiling ${budget.thresholdMs}ms, ` +
        `last ${breaches} checks above it (${check.latencyMs}ms)`,
    });
  }

  /**
   * Writes the incident, opens its timeline, arms the escalation ladder and
   * announces it. Notifications listen for the announcement — never for the
   * individual failed checks that led here.
   */
  private async openIncident(params: {
    monitor: MonitorOrm;
    workspaceId: string;
    cause: CheckStatus;
    trigger: IncidentTrigger;
    startedAt: Date;
    summary: string;
    /** Regions that confirmed the failure — empty for non-availability triggers. */
    affectedRegions?: MonitorRegion[];
  }): Promise<void> {
    const severity = classifyIncidentSeverity(params.monitor, params.trigger);
    const plan = await this.planEscalation(
      params.workspaceId,
      params.monitor,
      params.trigger,
      severity
    );

    const incident = await this.incidentService.openIncident(
      params.monitor,
      params.cause,
      params.startedAt,
      {
        trigger: params.trigger,
        severity,
        summary: params.summary,
        escalationPolicyId: plan.policyId,
        escalationNextAt: plan.firstTierAt,
        affectedRegions: params.affectedRegions ?? [],
      }
    );

    await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.DETECTED,
      message: params.summary,
      metadata: {
        trigger: params.trigger,
        severity,
        cause: params.cause,
        monitorId: params.monitor.id,
        regions: params.affectedRegions ?? [],
      },
    });

    this.logger.log(
      `Incident opened: ${incident.id} monitor=${params.monitor.id} trigger=${params.trigger} severity=${severity}`
    );

    await this.eventEmitter.emitAsync(INCIDENT_OPENED_EVENT, {
      workspaceId: params.workspaceId,
      incident,
      monitor: params.monitor,
    } satisfies IncidentOpenedEvent);
  }

  /**
   * A routing rule may name the ladder an incident should climb; when a matching
   * one does, its policy wins over the workspace default. With no such rule we
   * fall back to the default policy — which also declines to escalate SEV-3.
   */
  private async planEscalation(
    workspaceId: string,
    monitor: MonitorOrm,
    trigger: IncidentTrigger,
    severity: IncidentSeverity
  ): Promise<EscalationPlan> {
    const rules = await this.notificationRuleService.findAllByWorkspaceId(workspaceId);
    const tags = await this.tagService.findNamesByMonitorId(monitor.id);
    const routedPolicyId = getRoutedEscalationPolicyId(
      rules,
      { severity, trigger, monitorId: monitor.id },
      { environment: monitor.environment, tags }
    );

    return routedPolicyId
      ? this.escalationPlanner.planForPolicyId(routedPolicyId)
      : this.escalationPlanner.planFor(workspaceId, severity);
  }

  private async resolveIncident(
    monitor: MonitorOrm,
    workspaceId: string,
    incidentId: string
  ): Promise<void> {
    const incident = await this.incidentService.findById(incidentId);
    if (!incident) return;

    await this.incidentService.resolveIncident(incidentId, monitor.id);

    const resolvedAt = new Date();
    const durationSeconds = Math.max(
      0,
      Math.round((resolvedAt.getTime() - incident.startedAt.getTime()) / 1000)
    );

    await this.incidentEventService.record({
      incidentId,
      type: IncidentEventType.RESOLVED,
      message: `${monitor.name} recovered after ${durationSeconds}s`,
      metadata: { durationSeconds },
    });

    this.logger.log(`Incident resolved: ${incidentId} for monitor=${monitor.id}`);

    await this.eventEmitter.emitAsync(INCIDENT_RESOLVED_EVENT, {
      workspaceId,
      incident: { ...incident, resolvedAt } as IncidentOrm,
      monitor,
      durationSeconds,
    } satisfies IncidentResolvedEvent);
  }
}
