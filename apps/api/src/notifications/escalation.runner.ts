import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  EscalationTarget,
  EscalationTargetVariant,
  EscalationTier,
  IncidentEventType,
  IncidentOrm,
  NotificationChannel,
  NotificationOrm,
} from '@statter/database';
import { getMonitorRegionLabel } from '@statter/utils';
import { IncidentEventService } from '../incident/incident-event.service';
import { IncidentService } from '../incident/incident.service';
import { UsersService } from '../users/users.service';
import { EscalationPolicyService } from './services/escalation-policy.service';
import { OnCallScheduleService } from './services/on-call-schedule.service';
import { NotificationsService } from './services/notifications.service';
import { NotificationsDispatcher } from './notifications.dispatcher';
import { getOnCallParticipant } from './helpers/get-on-call';
import { isSilencedByQuietHours } from './helpers/quiet-hours';
import { NotificationPayload } from './types/notification.types';
import { TagService } from '../tag/tag.service';

/** Incidents examined per tick — a ceiling, not a target. */
const ESCALATION_BATCH_SIZE = 100;

/**
 * Walks unacknowledged incidents up their escalation ladder.
 *
 * Each tier fires only if the previous one stayed silent: an acknowledgement
 * or a resolution nulls `escalationNextAt`, so those incidents are never
 * picked up here in the first place.
 */
@Injectable()
export class EscalationRunner {
  private readonly logger = new Logger(EscalationRunner.name);
  private isRunning = false;

  constructor(
    private readonly incidentService: IncidentService,
    private readonly incidentEventService: IncidentEventService,
    private readonly escalationPolicyService: EscalationPolicyService,
    private readonly onCallScheduleService: OnCallScheduleService,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
    private readonly dispatcher: NotificationsDispatcher,
    private readonly tagService: TagService
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'incident-escalation' })
  async handleTick(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const due = await this.incidentService.findDueForEscalation(
        new Date(),
        ESCALATION_BATCH_SIZE
      );

      for (const incident of due) {
        await this.escalate(incident).catch((error) =>
          this.logger.error(`Escalation failed for incident=${incident.id}`, error)
        );
      }
    } finally {
      this.isRunning = false;
    }
  }

  private async escalate(incident: IncidentOrm): Promise<void> {
    const policy = incident.escalationPolicyId
      ? await this.escalationPolicyService.findById(incident.escalationPolicyId)
      : null;

    const tiers = [...(policy?.tiers ?? [])].sort((a, b) => a.order - b.order);
    const nextTierNumber = incident.escalationTier + 1;
    const tier = tiers[nextTierNumber - 1];

    if (!tier) {
      // Ran out of rungs. Repeat the chain if the policy asks for it, otherwise
      // stop escalating and leave the incident open for a human.
      const repeats = policy?.repeatTimes ?? 0;
      const chainsDone = Math.floor(incident.escalationTier / Math.max(1, tiers.length));

      if (tiers.length > 0 && chainsDone <= repeats && repeats > 0) {
        const first = tiers[0];
        await this.incidentService.updateEscalationState(
          incident.id,
          incident.escalationTier,
          new Date(Date.now() + first.delayMinutes * 60 * 1000)
        );
        return;
      }

      await this.incidentService.updateEscalationState(incident.id, incident.escalationTier, null);
      return;
    }

    const targets = await this.getTargets(incident, tier);
    const payload = await this.buildPayload(incident, nextTierNumber);

    await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.ESCALATED,
      message: `Escalated to tier ${nextTierNumber} (${targets.length} destination(s))`,
      metadata: { tier: nextTierNumber, targetCount: targets.length },
    });

    await this.dispatcher.deliver(targets, payload, incident.id);

    const followingTier = tiers[nextTierNumber];
    await this.incidentService.updateEscalationState(
      incident.id,
      nextTierNumber,
      followingTier ? new Date(Date.now() + followingTier.delayMinutes * 60 * 1000) : null
    );

    this.logger.log(`Incident ${incident.id} escalated to tier ${nextTierNumber}`);
  }

  private async getTargets(
    incident: IncidentOrm,
    tier: EscalationTier
  ): Promise<NotificationOrm[]> {
    const resolved: NotificationOrm[] = [];

    for (const target of tier.targets ?? []) {
      const destinations = await this.getTarget(incident, target);
      resolved.push(...destinations);
    }

    // The same person can appear in two targets of one tier; page them once.
    const seen = new Set<string>();
    return resolved.filter((destination) => {
      const key = `${destination.channel}:${JSON.stringify(destination.config)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private async getTarget(
    incident: IncidentOrm,
    target: EscalationTarget
  ): Promise<NotificationOrm[]> {
    switch (target.variant) {
      case EscalationTargetVariant.NOTIFICATION: {
        if (!target.notificationId) return [];
        const notification = await this.notificationsService.findByIdAndWorkspaceId(
          target.notificationId,
          incident.workspaceId
        );
        return notification?.enabled ? [notification] : [];
      }

      case EscalationTargetVariant.ON_CALL: {
        if (!target.scheduleId) return [];
        const schedule = await this.onCallScheduleService.findByIdAndWorkspaceId(
          target.scheduleId,
          incident.workspaceId
        );
        if (!schedule) return [];

        const participant = getOnCallParticipant(schedule, new Date());
        if (!participant) return [];

        return this.destinationsForUser(incident, participant.userId, participant.notificationId);
      }

      case EscalationTargetVariant.ALL_MEMBERS:
        return this.notificationsService.findEnabledByWorkspaceId(incident.workspaceId);

      default:
        return [];
    }
  }

  /**
   * How to reach one person: their configured personal channel, or their
   * account email. Personal quiet hours are honoured here — a SEV-1 still
   * rings through, anything quieter waits.
   */
  private async destinationsForUser(
    incident: IncidentOrm,
    userId: string,
    notificationId?: string
  ): Promise<NotificationOrm[]> {
    const user = await this.usersService.findById(userId);
    if (!user) return [];

    if (isSilencedByQuietHours(user.quietHours, incident.severity, new Date())) {
      this.logger.debug(`On-call user ${userId} is within quiet hours — skipped`);
      return [];
    }

    if (notificationId) {
      const notification = await this.notificationsService.findByIdAndWorkspaceId(
        notificationId,
        incident.workspaceId
      );
      if (notification?.enabled) return [notification];
    }

    // Synthesised, not persisted: a rotation must work before anyone has
    // configured a personal channel. Only the fields the dispatcher reads are
    // filled in — this object never reaches the database.
    const fallback: Pick<
      NotificationOrm,
      'id' | 'channel' | 'config' | 'enabled' | 'workspaceId' | 'quietHours' | 'name'
    > = {
      id: `oncall:${userId}`,
      channel: NotificationChannel.EMAIL,
      config: { email: user.email },
      enabled: true,
      workspaceId: incident.workspaceId,
      quietHours: null,
      name: `On-call: ${user.email}`,
    };

    return [fallback as NotificationOrm];
  }

  private async buildPayload(incident: IncidentOrm, tier: number): Promise<NotificationPayload> {
    const monitor = incident.monitor;
    const tags = await this.tagService.findNamesByMonitorId(incident.monitorId);

    return {
      variant: 'escalated',
      incidentId: incident.id,
      severity: incident.severity,
      trigger: incident.trigger,
      summary: incident.summary ?? `${monitor?.name ?? 'Monitor'} is still ${incident.cause}`,
      monitorId: incident.monitorId,
      monitorName: monitor?.name ?? 'Monitor',
      monitorUrl: monitor?.url ?? '',
      environment: monitor?.environment ?? 'production',
      tags,
      workspaceId: incident.workspaceId,
      region: (incident.affectedRegions?.length
        ? incident.affectedRegions
        : (monitor?.regions ?? [])
      )
        .map(getMonitorRegionLabel)
        .join(', '),
      status: incident.cause,
      statusCode: null,
      latencyMs: monitor?.lastLatencyMs ?? null,
      errorMessage: incident.summary,
      checkedAt: incident.startedAt,
      escalationTier: tier,
    };
  }
}
