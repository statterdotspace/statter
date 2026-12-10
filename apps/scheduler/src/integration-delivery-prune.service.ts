import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IntegrationDeliveryOrm, IntegrationDeliveryStatus } from '@statter/database';
import { Repository } from 'typeorm';
import { RETENTION } from './retention.constants';

const LOG = '[INTEGRATION DELIVERY PRUNE]';

@Injectable()
export class IntegrationDeliveryPruneService {
  private readonly logger = new Logger(IntegrationDeliveryPruneService.name);

  constructor(
    @InjectRepository(IntegrationDeliveryOrm)
    private readonly deliveryRepo: Repository<IntegrationDeliveryOrm>
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'integration-delivery-prune', timeZone: 'UTC' })
  async handleCron(): Promise<void> {
    await this.run();
  }

  async run(): Promise<number> {
    this.logger.debug(`${LOG}: tick started`);
    const startedAt = Date.now();
    const cutoff = new Date(
      Date.now() - RETENTION.integrationDeliveryRetentionDays * 24 * 60 * 60 * 1000
    );
    const finished = [IntegrationDeliveryStatus.SUCCEEDED, IntegrationDeliveryStatus.DEAD];
    let deleted = 0;

    try {
      while (true) {
        const doomed = this.deliveryRepo
          .createQueryBuilder('delivery')
          .select('delivery.id')
          .where('delivery.createdAt < :cutoff', { cutoff })
          .andWhere('delivery.status IN (:...finished)', { finished })
          .limit(RETENTION.pruneBatchSize);

        const result = await this.deliveryRepo
          .createQueryBuilder()
          .delete()
          .from(IntegrationDeliveryOrm)
          .where(`id IN (${doomed.getQuery()})`)
          .setParameters({ cutoff, finished })
          .execute();

        const affected = result.affected ?? 0;
        deleted += affected;

        if (affected < RETENTION.pruneBatchSize) break;
      }

      this.logger.log(`${LOG}: tick completed deleted=${deleted} in ${Date.now() - startedAt}ms`);
    } catch (error) {
      this.logger.error(`${LOG}: tick failed`, error);
    }

    return deleted;
  }
}
