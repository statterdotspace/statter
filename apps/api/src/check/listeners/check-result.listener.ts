import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CheckStatus } from '@statter/database';
import { IncidentService } from '../../incident/incident.service';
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
    private readonly incidentService: IncidentService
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
      const incident = await this.incidentService.openIncident(
        monitorEntity,
        check.status,
        check.checkedAt
      );
      this.logger.log(
        `Incident opened: ${incident.id} for monitor=${monitorEntity.id} cause=${check.status}`
      );
    }

    if (isUp && monitorEntity.activeIncidentId && counters.consecutiveSuccesses >= RECOVERY_THRESHOLD) {
      await this.incidentService.resolveIncident(monitorEntity.activeIncidentId, monitorEntity.id);
      this.logger.log(
        `Incident resolved: ${monitorEntity.activeIncidentId} for monitor=${monitorEntity.id}`
      );
    }
  }
}
