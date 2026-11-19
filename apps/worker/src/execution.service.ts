import { Injectable, Logger } from '@nestjs/common';
import { CheckJobPayload, CheckResultPayload } from '@statter/utils';
import { CheckerRegistryService } from './checkers/checker-registry.service';
import { zeroPhases } from './lib/timed-request';

/**
 * Types that are deliberately never executed here. A heartbeat is a push
 * check: the scheduler filters it out, so one arriving is a bug worth
 * shouting about — but recording a failed check for it would open an incident
 * on a monitor that is, as far as anyone can tell, perfectly healthy.
 */
const PUSH_ONLY_TYPES = new Set(['heartbeat']);

@Injectable()
export class ExecutionService {
  private readonly logger = new Logger(ExecutionService.name);

  constructor(private readonly checkerRegistryService: CheckerRegistryService) {}

  async execute(job: CheckJobPayload): Promise<CheckResultPayload | null> {
    const checker = this.checkerRegistryService.resolve(job);

    if (!checker) {
      if (PUSH_ONLY_TYPES.has(job.type)) {
        return null;
      }

      this.logger.error(
        `No checker registered for monitor type "${job.type}" ` +
          `(monitor=${job.monitorId} job=${job.jobId} region=${job.region}).`
      );

      return {
        monitorId: job.monitorId,
        checkedAt: new Date().toISOString(),
        region: job.region,
        status: 'down',
        statusCode: null,
        latencyMs: null,
        responseSizeBytes: null,
        errorMessage: `Monitor type "${job.type}" is not supported by the worker in region "${job.region}"`,
        ...zeroPhases(),
      };
    }

    return await checker.execute(job);
  }
}
