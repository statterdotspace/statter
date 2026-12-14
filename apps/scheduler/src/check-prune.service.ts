import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckOrm, CheckRollupDailyOrm, MonitorOrm } from '@statter/database';
import { getDeploymentMode, resolveHistoryDays, resolvePlanHistoryDays } from '@statter/utils';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { EditionService } from './edition.service';
import { RETENTION } from './retention.constants';
import { addUtcDays, parseUtcDay, startOfUtcDay, toUtcDayString } from './lib/utc-day';

/** Prefix for this job's logs: `[PRUNE]: …`. */
const LOG = '[PRUNE]';

/** A monitor, its workspace's plan, and how far it has been rolled up. */
interface PruneCandidateRow {
  monitorId: string;
  plan: string | null;
  status: string | null;
  /** Null while the monitor has never been rolled up — nothing may be deleted yet. */
  lastRolledDay: string | null;
}

interface PruneTotals {
  rawChecks: number;
  rollupDays: number;
}

/**
 * Deletes history that has outlived its window: raw `checks` after
 * `RETENTION.rawCheckRetentionDays`, rolled-up days after the plan's
 * `historyDays`. Never past the day a monitor is rolled up through, so pruning
 * cannot outrun the rollup job; only these two tables, in `LIMIT`ed batches;
 * every monitor every run, because nothing records a monitor it skipped.
 */
@Injectable()
export class CheckPruneService {
  private readonly logger = new Logger(CheckPruneService.name);

  constructor(
    @InjectRepository(CheckOrm)
    private readonly checkRepo: Repository<CheckOrm>,
    @InjectRepository(CheckRollupDailyOrm)
    private readonly rollupRepo: Repository<CheckRollupDailyOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>,
    private readonly editionService: EditionService,
    private readonly config: ConfigService
  ) {}

  /** After the rollup job's slot, so a day is aggregated before it can be pruned. */
  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'check-prune', timeZone: 'UTC' })
  async handleCron(): Promise<void> {
    await this.run();
  }

  async run(): Promise<PruneTotals> {
    this.logger.debug(`${LOG}: tick started`);
    const startedAt = Date.now();
    const now = new Date();
    const totals: PruneTotals = { rawChecks: 0, rollupDays: 0 };

    const mode = getDeploymentMode();
    let resolveDays = (candidate: PruneCandidateRow): number => resolvePlanHistoryDays(candidate);
    let pruneRollups = true;

    if (mode === 'self-hosted') {
      let edition: Awaited<ReturnType<EditionService['resolve']>> | null = null;

      try {
        edition = await this.editionService.resolve(now);
      } catch (error) {
        // The license state is unknown: never delete aggregates on a guess.
        this.logger.error(`${LOG}: cannot read license state, rollup pruning skipped`, error);
      }

      if (!edition) {
        pruneRollups = false;
        edition = {
          edition: 'community',
          state: 'invalid',
          features: [],
          expiresAt: null,
          graceEndsAt: null,
          activated: true,
        };
      }
      // Same precedence as the API (`getSelfHostedLimits`): the license limit,
      // then RETENTION_HISTORY_DAYS — otherwise the API would show history the
      // scheduler has already deleted.
      const configuredDays =
        edition.limits?.historyDays ??
        this.config.get<number | undefined>('deployment.historyDays');
      const days = resolveHistoryDays({ mode, edition: edition.edition, configuredDays });

      resolveDays = () => days;

      // A lost license only truncates what the API reads (community: 30 days).
      // Deleting daily aggregates would make that irreversible, so renewing the
      // license could never bring the history back — skip the rollup prune.
      // Raw checks are still pruned: they are bounded by rawCheckRetentionDays.
      // A manual deactivation (state `none`, no token) is NOT a loss: the user
      // chose community, so rollups older than 30 days are pruned as usual.
      const lost =
        ['expired', 'revoked', 'offline_expired'].includes(edition.state) ||
        (edition.state === 'invalid' && edition.activated);

      if (lost) {
        pruneRollups = false;
        this.logger.warn(
          `${LOG}: license state=${edition.state}, rollup pruning skipped, raw checks still pruned`
        );
      }
    }

    // Repeats a capped delete until a batch comes back short. One statement per
    // batch: no table-wide lock, and the job can stop between any two.
    const deleteInBatches = async (runBatch: () => Promise<number>): Promise<number> => {
      let deleted = 0;

      while (true) {
        const affected = await runBatch();

        deleted += affected;

        // A short batch means the cutoff has been reached for this scope.
        if (affected < RETENTION.pruneBatchSize) return deleted;
      }
    };

    let cursor: string | null = null;

    try {
      while (true) {
        // Monitors with what the cutoffs need: the plan's entitlement and the
        // newest rolled-up day. Paged, because an `IN (…)` of every monitor in
        // an install would blow past Postgres' bind-parameter limit.
        const pageQuery = this.monitorRepo
          .createQueryBuilder('monitor')
          .select('monitor.id', 'monitorId')
          .addSelect('subscription.plan', 'plan')
          .addSelect('subscription.status', 'status')
          .addSelect(
            (sub) =>
              // As text: a date column would come back as local midnight.
              sub
                .select('MAX(rolled.day)::text')
                .from(CheckRollupDailyOrm, 'rolled')
                .where('rolled.monitor_id = monitor.id'),
            'lastRolledDay'
          )
          .leftJoin('monitor.workspace', 'workspace')
          .leftJoin('workspace.subscription', 'subscription')
          .orderBy('monitor.id', 'ASC')
          .limit(RETENTION.monitorPageSize);

        if (cursor) {
          pageQuery.where('monitor.id > :cursor', { cursor });
        }

        const page = await pageQuery.getRawMany<PruneCandidateRow>();
        if (!page.length) break;

        cursor = page[page.length - 1]?.monitorId ?? null;

        // ── raw checks, per monitor ──────────────────────────────────────────
        for (const candidate of page) {
          // Not aggregated yet: keep everything, the next tick will prune it.
          if (!candidate.lastRolledDay) continue;

          const historyDays = resolveDays(candidate);
          // The plan caps the raw window too, and the window is whole UTC days:
          // a tick running later must not delete a few minutes more.
          const rawWindowDays = Math.min(RETENTION.rawCheckRetentionDays, historyDays);
          const windowCutoff = addUtcDays(now, -rawWindowDays);
          // Keep the newest rolled-up day: the next run needs the last check
          // before a day to close the interval that straddles midnight.
          const rollupFloor = addUtcDays(
            parseUtcDay(candidate.lastRolledDay),
            -RETENTION.rollupRedoDays
          );
          const cutoff = new Date(Math.min(windowCutoff.getTime(), rollupFloor.getTime()));

          totals.rawChecks += await deleteInBatches(async () => {
            // No `LIMIT` on `DELETE` in Postgres, hence the subquery (an index
            // scan on monitor_id, checked_at). The cutoff goes as an ISO string:
            // a `Date` parameter arrives as the host's wall clock and would move
            // the window by the server's UTC offset.
            const doomed = this.checkRepo
              .createQueryBuilder('check')
              .select('check.id')
              .where('check.monitor_id = :monitorId')
              .andWhere('check.checked_at < CAST(:cutoff AS timestamptz)')
              .limit(RETENTION.pruneBatchSize);

            const result = await this.checkRepo
              .createQueryBuilder()
              .delete()
              .from(CheckOrm)
              .where(`id IN (${doomed.getQuery()})`)
              .setParameters({
                monitorId: candidate.monitorId,
                cutoff: cutoff.toISOString(),
              })
              .execute();

            return result.affected ?? 0;
          });
        }

        // ── rolled-up days, grouped by plan ─────────────────────────────────
        const monitorsByHistoryDays = new Map<number, string[]>();

        for (const candidate of page) {
          const historyDays = resolveDays(candidate);
          const bucket = monitorsByHistoryDays.get(historyDays);

          if (bucket) {
            bucket.push(candidate.monitorId);
          } else {
            monitorsByHistoryDays.set(historyDays, [candidate.monitorId]);
          }
        }

        for (const [historyDays, monitorIds] of pruneRollups ? monitorsByHistoryDays : []) {
          const cutoffDay = toUtcDayString(addUtcDays(startOfUtcDay(now), -historyDays));

          totals.rollupDays += await deleteInBatches(async () => {
            const doomed = this.rollupRepo
              .createQueryBuilder('rollup')
              .select('rollup.id')
              .where('rollup.monitor_id IN (:...monitorIds)')
              // A `YYYY-MM-DD` string, cast for the same reason as above.
              .andWhere('rollup.day < CAST(:cutoffDay AS date)')
              .limit(RETENTION.pruneBatchSize);

            const result = await this.rollupRepo
              .createQueryBuilder()
              .delete()
              .from(CheckRollupDailyOrm)
              .where(`id IN (${doomed.getQuery()})`)
              .setParameters({ monitorIds, cutoffDay })
              .execute();

            return result.affected ?? 0;
          });
        }
      }

      this.logger.log(
        `${LOG}: tick completed checks=${totals.rawChecks} rollupDays=${totals.rollupDays} in ${
          Date.now() - startedAt
        }ms`
      );
    } catch (error) {
      this.logger.error(`${LOG}: tick failed`, error);
    }

    return totals;
  }
}
