/**
 * Retention windows and batch sizes. Constants, not env vars: they decide what
 * the product keeps. Aggregated history is not here — that is the plan's
 * `historyDays` (`PLAN_HISTORY_DAYS` in `@statter/utils`).
 */
export const RETENTION = {
  /** Raw `checks` live this long, before the plan's own history cap. */
  rawCheckRetentionDays: 35,

  /**
   * Already-written days re-computed per run. Zero = a day is written once:
   * re-doing it after its preceding check was pruned would come back with less
   * covered time, and a caught-up monitor would cost a statement for nothing.
   * The price is a check arriving over an hour late (the job runs at 01:00 UTC).
   */
  rollupRedoDays: 0,

  /** Ceiling on how far back a first run (or a long outage) will backfill. */
  rollupMaxBackfillDays: 400,

  /** Monitors per query — a page size, not a limit on the work. */
  monitorPageSize: 500,

  /** Rows per DELETE — the table must not be locked wholesale. */
  pruneBatchSize: 5000,

  auditLogRetentionDays: 365,

  integrationDeliveryRetentionDays: 30,
} as const;
