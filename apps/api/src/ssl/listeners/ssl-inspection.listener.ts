import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  CheckStatus,
  IncidentEventType,
  IncidentSeverity,
  IncidentTrigger,
  MonitorOrm,
  SslSnapshotOrm,
} from '@statter/database';
import type { SslSnapshotPayload } from '@statter/utils';
import {
  CHECK_RESULT_INGESTED_EVENT,
  CheckResultIngestedEvent,
} from '../../check/events/check-result-ingested.event';
import { IncidentEventService } from '../../incident/incident-event.service';
import { IncidentService } from '../../incident/incident.service';
import { classifySslSeverity } from '../../incident/helpers/classify-severity';
import {
  INCIDENT_OPENED_EVENT,
  IncidentOpenedEvent,
} from '../../incident/events/incident-lifecycle.events';
import {
  EscalationPlan,
  EscalationPlannerService,
} from '../../notifications/services/escalation-planner.service';
import { NotificationRuleService } from '../../notifications/services/notification-rule.service';
import { getRoutedEscalationPolicyId } from '../../notifications/helpers/match-rule';
import { TagService } from '../../tag/tag.service';
import { SslSnapshotService } from '../ssl-snapshot.service';
import { toGrade } from '../helpers/to-grade';

@Injectable()
export class SslInspectionListener {
  private readonly logger = new Logger(SslInspectionListener.name);

  constructor(
    private readonly sslSnapshotService: SslSnapshotService,
    private readonly incidentService: IncidentService,
    private readonly incidentEventService: IncidentEventService,
    private readonly escalationPlanner: EscalationPlannerService,
    private readonly notificationRuleService: NotificationRuleService,
    private readonly eventEmitter: EventEmitter2,
    private readonly tagService: TagService
  ) {}

  @OnEvent(CHECK_RESULT_INGESTED_EVENT)
  async handleCheckResultIngested(event: CheckResultIngestedEvent): Promise<void> {
    const snapshot = event.sslSnapshot;
    if (!snapshot) return;

    const stored = await this.persist(event.monitorEntity.id, snapshot);
    await this.evaluateExpiryWarning(event.monitorEntity, snapshot, stored);
  }

  private persist(monitorId: string, snapshot: SslSnapshotPayload): Promise<SslSnapshotOrm> {
    return this.sslSnapshotService.upsertByMonitorId(monitorId, {
      host: snapshot.host,
      port: snapshot.port,
      expiresAt: snapshot.expiresAt ? new Date(snapshot.expiresAt) : null,
      daysRemaining: snapshot.daysRemaining,
      subject: snapshot.subject,
      issuer: snapshot.issuer,
      fingerprint256: snapshot.fingerprint256,
      sans: snapshot.sans,
      chain: snapshot.chain,
      protocol: snapshot.protocol,
      cipherName: snapshot.cipherName,
      cipherBits: snapshot.cipherBits,
      forwardSecrecy: snapshot.forwardSecrecy,
      hsts: snapshot.hsts,
      hstsMaxAgeSeconds: snapshot.hstsMaxAgeSeconds,
      ocspStapled: snapshot.ocspStapled,
      selfSigned: snapshot.selfSigned,
      hostnameMatch: snapshot.hostnameMatch,
      grade: toGrade(snapshot.grade),
      gradeScore: snapshot.gradeScore,
      gradeNotes: snapshot.gradeNotes,
      checkedAt: new Date(),
    });
  }

  /**
   * Warnings escalate as the runway shrinks — 30 and 14 days are a nudge, 7 and
   * 1 open a real incident. Each rung fires once: `lastWarnedThresholdDays`
   * remembers how far down the ladder this certificate already is, so a daily
   * check doesn't re-announce the same 30-day warning thirty times.
   */
  private async evaluateExpiryWarning(
    monitor: MonitorOrm,
    snapshot: SslSnapshotPayload,
    stored: SslSnapshotOrm
  ): Promise<void> {
    const crossed = snapshot.thresholdCrossedDays;

    // A renewal landed: the certificate is clear of every threshold again, so
    // the ladder resets and the next expiry warns from the top.
    if (crossed === null) {
      if (stored.lastWarnedThresholdDays !== null) {
        await this.sslSnapshotService.setLastWarnedThreshold(stored.id, null);
      }
      return;
    }

    const alreadyWarned = stored.lastWarnedThresholdDays;
    // Thresholds narrow as expiry approaches, so only a *smaller* one is news.
    if (alreadyWarned !== null && crossed >= alreadyWarned) return;

    await this.sslSnapshotService.setLastWarnedThreshold(stored.id, crossed);

    const daysRemaining = snapshot.daysRemaining ?? crossed;
    const severity = classifySslSeverity(daysRemaining);
    const summary =
      `Certificate for ${snapshot.host} expires in ${daysRemaining} day(s) ` +
      `— issuer ${snapshot.issuer ?? 'unknown'}, grade ${snapshot.grade}`;

    // The early rungs are informational; only the last two are worth an
    // incident that can page somebody.
    if (crossed > 7) {
      this.logger.log(`SSL warning (${crossed}d) for monitor=${monitor.id}: ${summary}`);
      return;
    }

    if (monitor.activeIncidentId) return;

    const plan = await this.planEscalation(monitor, severity);
    const incident = await this.incidentService.openIncident(
      monitor,
      CheckStatus.DEGRADED,
      new Date(),
      {
        trigger: IncidentTrigger.SSL,
        severity,
        summary,
        escalationPolicyId: plan.policyId,
        escalationNextAt: plan.firstTierAt,
      }
    );

    await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.DETECTED,
      message: summary,
      metadata: {
        trigger: IncidentTrigger.SSL,
        thresholdDays: crossed,
        daysRemaining,
        grade: snapshot.grade,
      },
    });

    await this.eventEmitter.emitAsync(INCIDENT_OPENED_EVENT, {
      workspaceId: monitor.workspaceId,
      incident,
      monitor,
    } satisfies IncidentOpenedEvent);
  }

  /**
   * A routing rule may name the ladder this incident should climb; when a
   * matching one does, its policy wins over the workspace default. With no such
   * rule we fall back to the default policy — which also declines to escalate
   * SEV-3.
   */
  private async planEscalation(
    monitor: MonitorOrm,
    severity: IncidentSeverity
  ): Promise<EscalationPlan> {
    const rules = await this.notificationRuleService.findAllByWorkspaceId(monitor.workspaceId);
    const tags = await this.tagService.findNamesByMonitorId(monitor.id);
    const routedPolicyId = getRoutedEscalationPolicyId(
      rules,
      { severity, trigger: IncidentTrigger.SSL, monitorId: monitor.id },
      { environment: monitor.environment, tags }
    );

    return routedPolicyId
      ? this.escalationPlanner.planForPolicyId(routedPolicyId)
      : this.escalationPlanner.planFor(monitor.workspaceId, severity);
  }
}
