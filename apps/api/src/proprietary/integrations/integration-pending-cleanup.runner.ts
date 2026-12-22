// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PENDING_SETUP_TTL_MS } from './constants/integration-callback.constants';
import { IntegrationConnectionService } from './services/integration-connection.service';

@Injectable()
export class IntegrationPendingCleanupRunner {
  private readonly logger = new Logger(IntegrationPendingCleanupRunner.name);

  constructor(private readonly connectionService: IntegrationConnectionService) {}

  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'integration-pending-cleanup' })
  async handleTick(): Promise<void> {
    try {
      const removed = await this.connectionService.deletePendingCreatedBefore(
        new Date(Date.now() - PENDING_SETUP_TTL_MS)
      );
      if (removed > 0) this.logger.log(`Removed ${removed} unfinished integration setup(s)`);
    } catch (error) {
      this.logger.error('Cleaning up unfinished integration setups failed', error);
    }
  }
}
