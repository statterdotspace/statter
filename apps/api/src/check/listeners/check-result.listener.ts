import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CheckStatus } from '@statter/database';
import { IncidentService } from '../../incident/incident.service';
import { MaintenanceWindowService } from '../../maintenance-window/maintenance-window.service';
import { CheckGateway } from '../check.gateway';
import {
  CHECK_RESULT_INGESTED_EVENT,
  CheckResultIngestedEvent,
} from '../events/check-result-ingested.event';

const FAILURE_THRESHOLD = 3;
const RECOVERY_THRESHOLD = 3;

@Injectable()
export class CheckResultListener {
  private readonly logger = new Logger(CheckResultListener.name);

  constructor(
    private readonly checkGateway: CheckGateway,
    private readonly incidentService: IncidentService,
    private readonly maintenanceWindowService: MaintenanceWindowService
  ) {}

  @OnEvent(CHECK_RESULT_INGESTED_EVENT)
  async handleCheckResultIngested(event: CheckResultIngestedEvent): Promise<void> {
    this.checkGateway.emitCheckResult({
      workspaceId: event.workspaceId,
      monitorId: event.monitorId,
      check: event.check,
      monitor: event.monitor,
    });

    await this.evaluateIncident(event);
  }

  private async evaluateIncident(event: CheckResultIngestedEvent): Promise<void> {
    const { monitorEntity, check } = event;
    const isUp = check.status === CheckStatus.UP;

    const counters = await this.incidentService.updateConsecutiveCounters(monitorEntity.id, isUp);

    if (!isUp && !monitorEntity.activeIncidentId && counters.consecutiveFailures >= FAILURE_THRESHOLD) {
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
        // The incident is only confirmed on the Nth failure, but downtime really
        // began at the first failure — backdate the start by the threshold so the
        // reported downtime isn't understated by ~(threshold-1) check intervals.
        const backdatedStart = new Date(
          check.checkedAt.getTime() -
            (FAILURE_THRESHOLD - 1) * (monitorEntity.intervalSeconds ?? 60) * 1000
        );
        const incident = await this.incidentService.openIncident(
          monitorEntity,
          check.status,
          backdatedStart
        );
        this.logger.log(
          `Incident opened: ${incident.id} for monitor=${monitorEntity.id} cause=${check.status}`
        );
      }
    }

    if (isUp && monitorEntity.activeIncidentId && counters.consecutiveSuccesses >= RECOVERY_THRESHOLD) {
      await this.incidentService.resolveIncident(monitorEntity.activeIncidentId, monitorEntity.id);
      this.logger.log(
        `Incident resolved: ${monitorEntity.activeIncidentId} for monitor=${monitorEntity.id}`
      );
    }
  }
}
