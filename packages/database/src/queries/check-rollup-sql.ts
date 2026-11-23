/**
 * The SQL behind daily check rollups, shared by the scheduler (which writes
 * them) and the API (which reads them).
 */

export const CHECK_ROLLUP_TABLE = 'check_rollups_daily';

/**
 * Columns a `daily` row carries, in the order both branches of the union produce them.
 */
export const DAILY_METRIC_COLUMNS = [
  'total_checks',
  'up_checks',
  'down_checks',
  'degraded_checks',
  'timeout_checks',
  'observed_seconds',
  'down_seconds',
  'degraded_seconds',
  'latency_samples',
  'latency_sum_ms',
  'latency_min_ms',
  'latency_max_ms',
  'latency_p50_ms',
  'latency_p95_ms',
  'latency_p99_ms',
  'status_code_counts',
  'failure_reason_counts',
  'latency_bucket_counts',
] as const;

/** Statuses that count as "the response came back", i.e. latency is meaningful. */
const SUCCESSFUL_STATUSES = `('up', 'degraded')`;

/** Statuses that count as downtime in the time-weighted availability measure. */
const DOWN_STATUSES = `('down', 'timeout')`;

/**
 * Failure categories for the "top failure reasons" breakdown.
 */
export const FAILURE_REASON_CASE_SQL = `
  CASE
    WHEN status = 'timeout' THEN 'Timeout'
    WHEN error_message ILIKE '%timeout%' OR error_message ILIKE '%ETIMEDOUT%' THEN 'Timeout'
    WHEN error_message ILIKE '%certificate%' OR error_message ILIKE '%TLS%' OR error_message ILIKE '%SSL%' THEN 'TLS / certificate'
    WHEN error_message ILIKE '%ENOTFOUND%' OR error_message ILIKE '%getaddrinfo%' OR error_message ILIKE '%DNS%' THEN 'DNS'
    WHEN error_message ILIKE '%ECONNREFUSED%' OR error_message ILIKE '%refused%' THEN 'Connection refused'
    WHEN status_code >= 500 THEN '5xx server error'
    WHEN status_code >= 400 THEN '4xx client error'
    WHEN status = 'degraded' THEN 'Degraded'
    WHEN error_message IS NOT NULL THEN 'Other error'
    ELSE 'Down'
  END`;

/** Buckets for the response-time distribution breakdown. */
export const LATENCY_BUCKET_CASE_SQL = `
  CASE
    WHEN latency_ms < 200 THEN '<200 ms'
    WHEN latency_ms < 500 THEN '200–500 ms'
    WHEN latency_ms < 1000 THEN '500 ms – 1 s'
    WHEN latency_ms < 3000 THEN '1–3 s'
    ELSE '3 s+'
  END`;

export interface DailySqlOptions {
  scope: string;
  from: string;
  to: string;
  source: 'raw' | 'hybrid';
}

const toUtc = (expr: string): string => `((${expr})::timestamptz AT TIME ZONE 'UTC')`;

/**
 * Where the raw side takes over from the aggregates: midnight UTC that starts
 * yesterday, as a naive UTC timestamp.
 */
const RAW_CUTOVER_SQL = `(date_trunc('day', now() AT TIME ZONE 'UTC') - interval '1 day')`;

/**
 * CTE list (no leading `WITH`) ending in a relation called `daily`, one row per
 * monitor × region × UTC day.
 *
 * The caller wraps it: `WITH ${buildDailySourceSql(...)} SELECT ... FROM daily`.
 */
export const buildDailySourceSql = ({ scope, from, to, source }: DailySqlOptions): string => {
  const hybrid = source === 'hybrid';

  const rawFrom = hybrid ? `GREATEST(${toUtc(from)}, ${RAW_CUTOVER_SQL})` : toUtc(from);

  const windowStart = hybrid
    ? `GREATEST((${from})::timestamptz - interval '1 day', ((${RAW_CUTOVER_SQL} - interval '1 day') AT TIME ZONE 'UTC'))`
    : `(${from})::timestamptz - interval '1 day'`;

  const rollupBranch = hybrid
    ? `
  SELECT
    src.monitor_id,
    src.region::text AS region,
    src.day,
    ${DAILY_METRIC_COLUMNS.map((column) => `src.${column}`).join(',\n    ')}
  FROM ${CHECK_ROLLUP_TABLE} src
  WHERE ${scope}
    AND src.day >= ${toUtc(from)}::date
    AND src.day <= LEAST(
      ${toUtc(to)} - interval '1 microsecond',
      ${RAW_CUTOVER_SQL} - interval '1 microsecond'
    )::date
  UNION ALL`
    : '';

  return `
  raw_window AS (
    SELECT
      src.monitor_id,
      src.region,
      src.status,
      src.status_code,
      src.latency_ms,
      src.error_message,
      (src.checked_at AT TIME ZONE 'UTC') AS checked_at,
      (LEAD(src.checked_at) OVER (
        PARTITION BY src.monitor_id, src.region ORDER BY src.checked_at
      ) AT TIME ZONE 'UTC') AS next_checked_at,
      ${rawFrom} AS raw_from
    FROM checks src
    WHERE ${scope}
      AND src.checked_at >= ${windowStart}
      AND src.checked_at < (${to})::timestamptz
  ),
  raw_counts AS (
    SELECT
      monitor_id,
      region,
      checked_at::date AS day,
      COUNT(*)::int                                                              AS total_checks,
      COUNT(*) FILTER (WHERE status = 'up')::int                                 AS up_checks,
      COUNT(*) FILTER (WHERE status = 'down')::int                               AS down_checks,
      COUNT(*) FILTER (WHERE status = 'degraded')::int                           AS degraded_checks,
      COUNT(*) FILTER (WHERE status = 'timeout')::int                            AS timeout_checks,
      COUNT(latency_ms) FILTER (WHERE status IN ${SUCCESSFUL_STATUSES})::int      AS latency_samples,
      COALESCE(SUM(latency_ms) FILTER (WHERE status IN ${SUCCESSFUL_STATUSES}), 0)::bigint AS latency_sum_ms,
      MIN(latency_ms) FILTER (WHERE status IN ${SUCCESSFUL_STATUSES})::int        AS latency_min_ms,
      MAX(latency_ms) FILTER (WHERE status IN ${SUCCESSFUL_STATUSES})::int        AS latency_max_ms,
      ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms)
        FILTER (WHERE status IN ${SUCCESSFUL_STATUSES} AND latency_ms IS NOT NULL))::int AS latency_p50_ms,
      ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)
        FILTER (WHERE status IN ${SUCCESSFUL_STATUSES} AND latency_ms IS NOT NULL))::int AS latency_p95_ms,
      ROUND(percentile_cont(0.99) WITHIN GROUP (ORDER BY latency_ms)
        FILTER (WHERE status IN ${SUCCESSFUL_STATUSES} AND latency_ms IS NOT NULL))::int AS latency_p99_ms
    FROM raw_window
    WHERE checked_at >= raw_from
    GROUP BY monitor_id, region, checked_at::date
  ),
  raw_spans AS (
    SELECT
      monitor_id,
      region,
      status,
      GREATEST(checked_at, raw_from)             AS span_from,
      LEAST(next_checked_at, ${toUtc(to)})       AS span_to
    FROM raw_window
    WHERE next_checked_at IS NOT NULL
  ),
  raw_seconds AS (
    SELECT
      s.monitor_id,
      s.region,
      gs.day::date AS day,
      SUM(EXTRACT(EPOCH FROM (
        LEAST(s.span_to, gs.day + interval '1 day') - GREATEST(s.span_from, gs.day)
      )))::numeric AS observed_seconds,
      COALESCE(SUM(EXTRACT(EPOCH FROM (
        LEAST(s.span_to, gs.day + interval '1 day') - GREATEST(s.span_from, gs.day)
      ))) FILTER (WHERE s.status IN ${DOWN_STATUSES}), 0)::numeric AS down_seconds,
      COALESCE(SUM(EXTRACT(EPOCH FROM (
        LEAST(s.span_to, gs.day + interval '1 day') - GREATEST(s.span_from, gs.day)
      ))) FILTER (WHERE s.status = 'degraded'), 0)::numeric AS degraded_seconds
    FROM raw_spans s
    CROSS JOIN LATERAL generate_series(
      date_trunc('day', s.span_from),
      date_trunc('day', s.span_to - interval '1 microsecond'),
      interval '1 day'
    ) AS gs(day)
    WHERE s.span_to > s.span_from
    GROUP BY s.monitor_id, s.region, gs.day
  ),
  raw_status_codes AS (
    SELECT monitor_id, region, day, jsonb_object_agg(bucket_key, bucket_count) AS status_code_counts
    FROM (
      SELECT
        monitor_id,
        region,
        checked_at::date AS day,
        COALESCE(status_code::text, 'n/a') AS bucket_key,
        COUNT(*)::int AS bucket_count
      FROM raw_window
      WHERE checked_at >= raw_from
      GROUP BY monitor_id, region, checked_at::date, COALESCE(status_code::text, 'n/a')
    ) grouped
    GROUP BY monitor_id, region, day
  ),
  raw_failure_reasons AS (
    SELECT monitor_id, region, day, jsonb_object_agg(bucket_key, bucket_count) AS failure_reason_counts
    FROM (
      SELECT
        monitor_id,
        region,
        checked_at::date AS day,
        ${FAILURE_REASON_CASE_SQL} AS bucket_key,
        COUNT(*)::int AS bucket_count
      FROM raw_window
      WHERE checked_at >= raw_from
        AND status <> 'up'
      GROUP BY monitor_id, region, checked_at::date, ${FAILURE_REASON_CASE_SQL}
    ) grouped
    GROUP BY monitor_id, region, day
  ),
  raw_latency_buckets AS (
    SELECT monitor_id, region, day, jsonb_object_agg(bucket_key, bucket_count) AS latency_bucket_counts
    FROM (
      SELECT
        monitor_id,
        region,
        checked_at::date AS day,
        ${LATENCY_BUCKET_CASE_SQL} AS bucket_key,
        COUNT(*)::int AS bucket_count
      FROM raw_window
      WHERE checked_at >= raw_from
        AND latency_ms IS NOT NULL
        AND status IN ${SUCCESSFUL_STATUSES}
      GROUP BY monitor_id, region, checked_at::date, ${LATENCY_BUCKET_CASE_SQL}
    ) grouped
    GROUP BY monitor_id, region, day
  ),
  raw_daily AS (
    SELECT
      keys.monitor_id,
      keys.region::text AS region,
      keys.day,
      COALESCE(counts.total_checks, 0)      AS total_checks,
      COALESCE(counts.up_checks, 0)         AS up_checks,
      COALESCE(counts.down_checks, 0)       AS down_checks,
      COALESCE(counts.degraded_checks, 0)   AS degraded_checks,
      COALESCE(counts.timeout_checks, 0)    AS timeout_checks,
      COALESCE(seconds.observed_seconds, 0)::numeric AS observed_seconds,
      COALESCE(seconds.down_seconds, 0)::numeric     AS down_seconds,
      COALESCE(seconds.degraded_seconds, 0)::numeric AS degraded_seconds,
      COALESCE(counts.latency_samples, 0)   AS latency_samples,
      COALESCE(counts.latency_sum_ms, 0)::bigint AS latency_sum_ms,
      counts.latency_min_ms,
      counts.latency_max_ms,
      counts.latency_p50_ms,
      counts.latency_p95_ms,
      counts.latency_p99_ms,
      COALESCE(codes.status_code_counts, '{}'::jsonb)      AS status_code_counts,
      COALESCE(reasons.failure_reason_counts, '{}'::jsonb) AS failure_reason_counts,
      COALESCE(buckets.latency_bucket_counts, '{}'::jsonb) AS latency_bucket_counts
    FROM (
      SELECT monitor_id, region, day FROM raw_counts
      UNION
      SELECT monitor_id, region, day FROM raw_seconds
    ) keys
    LEFT JOIN raw_counts counts           USING (monitor_id, region, day)
    LEFT JOIN raw_seconds seconds         USING (monitor_id, region, day)
    LEFT JOIN raw_status_codes codes      USING (monitor_id, region, day)
    LEFT JOIN raw_failure_reasons reasons USING (monitor_id, region, day)
    LEFT JOIN raw_latency_buckets buckets USING (monitor_id, region, day)
  ),
  daily AS (${rollupBranch}
  SELECT
    monitor_id,
    region,
    day,
    ${DAILY_METRIC_COLUMNS.join(',\n    ')}
  FROM raw_daily
  )`;
};

/**
 * Average of per-day percentiles, weighted by how many samples each day had.
 */
export const weightedLatencySql = (column: string): string => `
  ROUND(
    SUM(${column}::numeric * latency_samples) FILTER (WHERE ${column} IS NOT NULL)
      / NULLIF(SUM(latency_samples) FILTER (WHERE ${column} IS NOT NULL), 0)
  )::bigint`;

/**
 * Counts per key for one of the jsonb distribution columns, summed over every
 * row of `daily` that the surrounding query selected.
 */
export const buildJsonbBreakdownSql = (column: string, scopeSql = 'TRUE'): string => `
  SELECT entry.key AS bucket_key, SUM(entry.value::bigint) AS bucket_count
  FROM daily
  CROSS JOIN LATERAL jsonb_each_text(daily.${column}) AS entry(key, value)
  WHERE ${scopeSql}
  GROUP BY entry.key`;

/**
 * Checks observed per monitor per UTC day, from raw rows and rollups together.
 */
export const buildDailyObservationCountsSql = ({
  scope,
  from,
  to,
}: Omit<DailySqlOptions, 'source'>): string => `
  SELECT monitor_id, day, SUM(observed_checks)::bigint AS observed_checks
  FROM (
    SELECT
      src.monitor_id,
      (src.checked_at AT TIME ZONE 'UTC')::date AS day,
      COUNT(*)::bigint AS observed_checks
    FROM checks src
    WHERE ${scope}
      AND src.checked_at >= GREATEST(
        (${from})::timestamptz,
        (${RAW_CUTOVER_SQL} AT TIME ZONE 'UTC')
      )
      AND src.checked_at < (${to})::timestamptz
    GROUP BY src.monitor_id, (src.checked_at AT TIME ZONE 'UTC')::date
    UNION ALL
    SELECT src.monitor_id, src.day, SUM(src.total_checks)::bigint
    FROM ${CHECK_ROLLUP_TABLE} src
    WHERE ${scope}
      AND src.day >= ${toUtc(from)}::date
      AND src.day <= (${toUtc(to)} - interval '1 microsecond')::date
    GROUP BY src.monitor_id, src.day
  ) sources
  GROUP BY monitor_id, day`;
