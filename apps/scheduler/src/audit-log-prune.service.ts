import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AuditLogOrm } from '@statter/database';
import { Repository } from 'typeorm';
import { RETENTION } from './retention.constants';

const LOG = '[AUDIT PRUNE]';

@Injectable()
export class AuditLogPruneService {
  private readonly logger = new Logger(AuditLogPruneService.name);

  constructor(
    @InjectRepository(AuditLogOrm)
    private readonly auditLogRepo: Repository<AuditLogOrm>
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'audit-log-prune', timeZone: 'UTC' })
  async handleCron(): Promise<void> {
    await this.run();
  }

  async run(): Promise<number> {
    this.logger.debug(`${LOG}: tick started`);
    const startedAt = Date.now();
    const cutoff = new Date(Date.now() - RETENTION.auditLogRetentionDays * 24 * 60 * 60 * 1000);
    let deleted = 0;

    try {
      while (true) {
        const doomed = this.auditLogRepo
          .createQueryBuilder('log')
          .select('log.id')
          .where('log.createdAt < :cutoff', { cutoff })
          .limit(RETENTION.pruneBatchSize);

        const result = await this.auditLogRepo
          .createQueryBuilder()
          .delete()
          .from(AuditLogOrm)
          .where(`id IN (${doomed.getQuery()})`)
          .setParameters({ cutoff })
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
