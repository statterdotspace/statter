import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  buildDailySourceSql,
  CHECK_ROLLUP_TABLE,
  CheckOrm,
  CheckRollupDailyOrm,
  DAILY_METRIC_COLUMNS,
  MonitorOrm,
} from '@statter/database';
import { Repository } from 'typeorm';
import { RETENTION } from './retention.constants';

import { addUtcDays, parseUtcDay, startOfUtcDay, toUtcDayString } from './lib/utc-day';

/** Prefix for this job's logs: `[ROLLUP]: …`. */
const LOG = '[ROLLUP]';

interface RollupCandidateRow {
  monitorId: string;
  /** Never null: the query only returns monitors that have at least one check. */
  firstCheckAt: Date;
  /** Null until the monitor has been rolled up for the first time. */
  lastRolledDay: string | null;
}

/**
 * Rolls raw checks up into one row per monitor × region × **closed** UTC day,
 * upserted on that key. Every monitor with checks is visited on every run: one
 * left behind would have no readable history past yesterday and never be pruned.
 */
@Injectable()
export class CheckRollupService {
  private readonly logger = new Logger(CheckRollupService.name);

  constructor(
    @InjectRepository(CheckRollupDailyOrm)
    private readonly rollupRepo: Repository<CheckRollupDailyOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  /** Once a night; the zone is pinned because the buckets are UTC days. */
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { name: 'check-rollup', timeZone: 'UTC' })
  async handleCron(): Promise<void> {
    await this.run();
  }

  /** Rolls up every monitor with closed days outstanding. Returns rows written. */
  async run(): Promise<number> {
    this.logger.debug(`${LOG}: tick started`);
    const startedAt = Date.now();
    // One "yesterday" for the whole run, even if the tick straddles midnight.
    const yesterday = addUtcDays(new Date(), -1);
    const earliestAllowed = addUtcDays(yesterday, -(RETENTION.rollupMaxBackfillDays - 1));

    const insertColumns = ['monitor_id', 'region', 'day', ...DAILY_METRIC_COLUMNS];
    const dailySql = buildDailySourceSql({
      scope: 'src.monitor_id = $1::uuid',
      from: '$2',
      to: '$3',
      source: 'raw',
    });

    let cursor: string | null = null;
    let monitors = 0;
    let writtenRows = 0;

    try {
      while (true) {
        // Monitors with checks, plus the two edges a window needs: where their
        // history starts and how far it is rolled up. Ordered by id so Postgres
        // walks the primary key and resolves the edges only for the page.
        const pageQuery = this.monitorRepo
          .createQueryBuilder('monitor')
          .select('monitor.id', 'monitorId')
          .addSelect(
            (sub) =>
              sub
                .select('MIN(oldest.checked_at)')
                .from(CheckOrm, 'oldest')
                .where('oldest.monitor_id = monitor.id'),
            'firstCheckAt'
          )
          .addSelect(
            (sub) =>
              // As text: the driver hands a date back as local midnight.
              sub
                .select('MAX(rolled.day)::text')
                .from(CheckRollupDailyOrm, 'rolled')
                .where('rolled.monitor_id = monitor.id'),
            'lastRolledDay'
          )
          .where((qb) => {
            const hasChecks = qb
              .subQuery()
              .select('1')
              .from(CheckOrm, 'any_check')
              .where('any_check.monitor_id = monitor.id')
              .getQuery();

            // A monitor that has never been checked has no day to compute.
            return `EXISTS ${hasChecks}`;
          })
          .orderBy('monitor.id', 'ASC')
          .limit(RETENTION.monitorPageSize);

        if (cursor) {
          pageQuery.andWhere('monitor.id > :cursor', { cursor });
        }

        const page = await pageQuery.getRawMany<RollupCandidateRow>();
        if (!page.length) break;

        // Keyset on the id: this run cannot change the ordering, so the walk
        // always terminates and never repeats a page.
        cursor = page[page.length - 1]?.monitorId ?? null;

        for (const candidate of page) {
          const firstRawDay = startOfUtcDay(candidate.firstCheckAt);
          const lastRolled = candidate.lastRolledDay ? parseUtcDay(candidate.lastRolledDay) : null;

          // The day after the newest one written, or earlier if days are re-done.
          const resumeFrom = lastRolled
            ? addUtcDays(lastRolled, 1 - RETENTION.rollupRedoDays)
            : firstRawDay;

          const fromDay = new Date(
            Math.max(resumeFrom.getTime(), firstRawDay.getTime(), earliestAllowed.getTime())
          );

          // Caught up: nothing closed is left to compute for this monitor.
          if (fromDay.getTime() > yesterday.getTime()) continue;

          // A day with no raw checks produces no row, so a pruned day can never
          // be overwritten with an empty aggregate. Raw SQL because the query
          // builder cannot insert from a select; RETURNING gives the row count.
          const written = await this.rollupRepo.query<{ monitor_id: string }[]>(
            `
            INSERT INTO ${CHECK_ROLLUP_TABLE} (${insertColumns
              .map((column) => `"${column}"`)
              .join(', ')}, "updated_at")
            WITH ${dailySql}
            SELECT
              daily.monitor_id,
              daily.region::"public"."check_rollups_daily_region_enum",
              daily.day,
              ${DAILY_METRIC_COLUMNS.map((column) => `daily.${column}`).join(',\n              ')},
              now()
            FROM daily
            ON CONFLICT ("monitor_id", "region", "day") DO UPDATE SET
              ${DAILY_METRIC_COLUMNS.map((column) => `"${column}" = EXCLUDED."${column}"`).join(
                ',\n              '
              )},
              "updated_at" = now()
            RETURNING "monitor_id"
            `,
            [
              candidate.monitorId,
              `${toUtcDayString(fromDay)}T00:00:00.000Z`,
              // Exclusive upper bound: the day after the last day of the window.
              `${toUtcDayString(addUtcDays(yesterday, 1))}T00:00:00.000Z`,
            ]
          );

          writtenRows += written.length;
          monitors += 1;
        }
      }

      this.logger.log(
        `${LOG}: tick completed monitors=${monitors} rows=${writtenRows} in ${
          Date.now() - startedAt
        }ms`
      );
    } catch (error) {
      this.logger.error(`${LOG}: tick failed`, error);
    }

    return writtenRows;
  }
}
