import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  buildDailySourceSql,
  buildJsonbBreakdownSql,
  CheckOrm,
  IncidentOrm,
  MonitorOrm,
  weightedLatencySql,
} from '@statter/database';
import { Repository } from 'typeorm';
import { checkHistorySource } from '../core/lib/check-history-window';

export interface AnalyticsFilters {
  tagId?: string;
  monitorId?: string;
  domain?: string;
}

export interface SloRawRow {
  monitor_id: string;
  monitor_name: string;
  slo_target_pct: string | number;
  total_seconds: string | number;
  down_seconds: string | number;
}

export interface SlaReportRawRow extends SloRawRow {
  monitor_url: string | null;
  incident_count: string | number;
  incident_seconds: string | number;
  mttr_seconds: string | number | null;
  longest_incident_seconds: string | number;
}

export interface IncidentAggregateRaw {
  total_incidents: string | number;
  open_incidents: string | number;
  resolved_incidents: string | number;
  mttr_seconds: string | number | null;
  mtbf_seconds: string | number | null;
}

export interface IncidentTrendRaw {
  /** Postgres hands a timestamptz back as a `Date`; no re-parsing needed. */
  bucket: Date;
  incident_count: string | number;
}

export interface TimeseriesRaw {
  /** Postgres hands a timestamptz back as a `Date`; no re-parsing needed. */
  bucket: Date;
  region: string;
  min_ms: string | number | null;
  avg_ms: string | number | null;
  max_ms: string | number | null;
  up_checks: string | number;
  down_checks: string | number;
  total_checks: string | number;
}

export interface BreakdownRaw {
  key: string | null;
  label: string | null;
  count: string | number;
  down_count?: string | number;
  p95_ms?: string | number | null;
}

export interface BreakdownRawGroups {
  byRegion: BreakdownRaw[];
  byCheckStatus: BreakdownRaw[];
  byStatusCode: BreakdownRaw[];
  // `count` carries the block's primary numeric: downtime seconds (leastReliable),
  // p95 ms (slowest), or a check count (failureReasons / latencyDistribution).
  leastReliable: BreakdownRaw[];
  slowest: BreakdownRaw[];
  failureReasons: BreakdownRaw[];
  latencyDistribution: BreakdownRaw[];
}

/**
 * Workspace-wide reporting over check history. Every query reads the `daily`
 * relation from `buildDailySourceSql` (rolled-up days plus the last raw ones),
 * so a 90-day chart survives pruning: both sides aggregate with the same SQL.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(CheckOrm) private readonly checkRepo: Repository<CheckOrm>,
    @InjectRepository(IncidentOrm) private readonly incidentRepo: Repository<IncidentOrm>,
    @InjectRepository(MonitorOrm) private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  /** Tag / monitor / domain filters, appended with dynamic `$n` positions. */
  private monitorFilterSql(params: unknown[], filters: AnalyticsFilters, alias = 'm'): string {
    let sql = '';
    if (filters.tagId) {
      params.push(filters.tagId);
      sql += ` AND ${alias}.id IN (SELECT mt.monitor_id FROM monitor_tags mt WHERE mt.tag_id = $${params.length})`;
    }
    if (filters.monitorId) {
      params.push(filters.monitorId);
      sql += ` AND ${alias}.id = $${params.length}`;
    }
    if (filters.domain) {
      params.push(filters.domain);
      sql += ` AND ${alias}.domain = $${params.length}`;
    }
    return sql;
  }

  /** The `daily` CTEs, spliced after the caller's own `monitor_scope` CTE. */
  private dailyForScope(from: Date, to: Date): string {
    return buildDailySourceSql({
      scope: 'src.monitor_id IN (SELECT id FROM monitor_scope)',
      from: '$2',
      to: '$3',
      source: checkHistorySource(from, to),
    });
  }

  /**
   * Per-monitor uptime для періоду. Time-weighted: a check covers the time
   * until the next one in its region, which is what a rolled-up day stores.
   */
  async getSloRows(
    workspaceId: string,
    from: Date,
    to: Date,
    limit: number,
    filters: AnalyticsFilters = {}
  ): Promise<SloRawRow[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString(), limit];
    const monitorFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<SloRawRow[]>(
      `
      WITH monitor_scope AS (
        SELECT m.id, m.name, m.slo_target_pct
        FROM monitors m
        WHERE m.workspace_id = $1
          ${monitorFilter}
      ),
      ${this.dailyForScope(from, to)},
      aggregated AS (
        SELECT
          monitor_id,
          SUM(observed_seconds) AS total_seconds,
          SUM(down_seconds)     AS down_seconds
        FROM daily
        GROUP BY monitor_id
      )
      SELECT
        ms.id AS monitor_id,
        ms.name AS monitor_name,
        ms.slo_target_pct AS slo_target_pct,
        COALESCE(a.total_seconds, 0) AS total_seconds,
        COALESCE(a.down_seconds, 0) AS down_seconds
      FROM monitor_scope ms
      LEFT JOIN aggregated a ON a.monitor_id = ms.id
      ORDER BY (ms.slo_target_pct - CASE
          WHEN COALESCE(a.total_seconds, 0) > 0
            THEN (1 - a.down_seconds / a.total_seconds) * 100
          ELSE 100
        END) DESC
      LIMIT $4
      `,
      params
    );
  }

  /** One row per monitor for an SLA report — same source as `getSloRows`. */
  async getSlaReportRows(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters = {}
  ): Promise<SlaReportRawRow[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const monitorFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<SlaReportRawRow[]>(
      `
      WITH monitor_scope AS (
        SELECT m.id, m.name, m.url, m.slo_target_pct
        FROM monitors m
        WHERE m.workspace_id = $1
          ${monitorFilter}
      ),
      ${this.dailyForScope(from, to)},
      availability AS (
        SELECT
          monitor_id,
          SUM(observed_seconds) AS total_seconds,
          SUM(down_seconds)     AS down_seconds
        FROM daily
        GROUP BY monitor_id
      ),
      incident_stats AS (
        -- Clipped to the window: an incident that started earlier, or is still
        -- open, contributes only the part inside it.
        SELECT
          i.monitor_id,
          COUNT(*) AS incident_count,
          COALESCE(SUM(GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(COALESCE(i.resolved_at, now()), $3::timestamptz)
              - GREATEST(i.started_at, $2::timestamptz)
          )))), 0) AS incident_seconds,
          COALESCE(MAX(GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(COALESCE(i.resolved_at, now()), $3::timestamptz)
              - GREATEST(i.started_at, $2::timestamptz)
          )))), 0) AS longest_incident_seconds,
          AVG(EXTRACT(EPOCH FROM (i.resolved_at - i.started_at)))
            FILTER (WHERE i.resolved_at IS NOT NULL) AS mttr_seconds
        FROM incidents i
        WHERE i.monitor_id IN (SELECT id FROM monitor_scope)
          AND i.started_at < $3::timestamptz
          AND COALESCE(i.resolved_at, now()) > $2::timestamptz
        GROUP BY i.monitor_id
      )
      SELECT
        ms.id AS monitor_id,
        ms.name AS monitor_name,
        ms.url AS monitor_url,
        ms.slo_target_pct AS slo_target_pct,
        COALESCE(a.total_seconds, 0) AS total_seconds,
        COALESCE(a.down_seconds, 0) AS down_seconds,
        COALESCE(s.incident_count, 0) AS incident_count,
        COALESCE(s.incident_seconds, 0) AS incident_seconds,
        COALESCE(s.longest_incident_seconds, 0) AS longest_incident_seconds,
        s.mttr_seconds AS mttr_seconds
      FROM monitor_scope ms
      LEFT JOIN availability a ON a.monitor_id = ms.id
      LEFT JOIN incident_stats s ON s.monitor_id = ms.id
      ORDER BY ms.name ASC
      `,
      params
    );
  }

  async getIncidentAggregate(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters = {}
  ): Promise<IncidentAggregateRaw> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const projectFilter = this.monitorFilterSql(params, filters);

    const rows = await this.incidentRepo.query<IncidentAggregateRaw[]>(
      `
      WITH scoped AS (
        SELECT i.*
        FROM incidents i
        JOIN monitors m ON m.id = i.monitor_id
        WHERE i.workspace_id = $1
          AND i.started_at BETWEEN $2::timestamptz AND $3::timestamptz
          ${projectFilter}
      ),
      gap AS (
        SELECT
          started_at,
          LAG(started_at) OVER (ORDER BY started_at) AS prev_started_at
        FROM scoped
      )
      SELECT
        (SELECT COUNT(*) FROM scoped) AS total_incidents,
        (SELECT COUNT(*) FROM scoped WHERE status = 'open') AS open_incidents,
        (SELECT COUNT(*) FROM scoped WHERE status = 'resolved') AS resolved_incidents,
        (
          SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - started_at)))
          FROM scoped
          WHERE status = 'resolved' AND resolved_at IS NOT NULL
        ) AS mttr_seconds,
        (
          SELECT AVG(EXTRACT(EPOCH FROM (started_at - prev_started_at)))
          FROM gap
          WHERE prev_started_at IS NOT NULL
        ) AS mtbf_seconds
      `,
      params
    );

    return rows[0];
  }

  async getIncidentTrend(
    workspaceId: string,
    from: Date,
    to: Date,
    bucketInterval: '1 hour' | '1 day',
    filters: AnalyticsFilters = {}
  ): Promise<IncidentTrendRaw[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString(), bucketInterval];
    const projectFilter = this.monitorFilterSql(params, filters);

    return this.incidentRepo.query<IncidentTrendRaw[]>(
      `
      WITH buckets AS (
        SELECT generate_series(
          date_trunc(
            CASE WHEN $4 = '1 hour' THEN 'hour' ELSE 'day' END,
            $2::timestamptz
          ),
          $3::timestamptz,
          $4::interval
        ) AS bucket
      )
      SELECT
        b.bucket AS bucket,
        COUNT(i.id) AS incident_count
      FROM buckets b
      LEFT JOIN incidents i
        ON i.workspace_id = $1
        AND i.started_at >= b.bucket
        AND i.started_at < b.bucket + $4::interval
      LEFT JOIN monitors m ON m.id = i.monitor_id
      WHERE TRUE ${projectFilter}
      GROUP BY b.bucket
      ORDER BY b.bucket
      `,
      params
    );
  }

  async countIncidentsInRange(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters = {}
  ): Promise<number> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const projectFilter = this.monitorFilterSql(params, filters);

    const rows = await this.incidentRepo.query<{ count: string }[]>(
      `
      SELECT COUNT(*) AS count
      FROM incidents i
      JOIN monitors m ON m.id = i.monitor_id
      WHERE i.workspace_id = $1
        AND i.started_at BETWEEN $2::timestamptz AND $3::timestamptz
        ${projectFilter}
      `,
      params
    );

    return Number(rows[0]?.count ?? 0);
  }

  /**
   * Latency / обсяг чеків по бакетах і регіонах — один набір даних на всі 3
   * метрики графіка. Добовий бакет = один рядок агрегату, погодинний — сирий.
   */
  async getTimeseries(
    workspaceId: string,
    from: Date,
    to: Date,
    bucketTrunc: 'hour' | 'day',
    filters: AnalyticsFilters = {}
  ): Promise<TimeseriesRaw[]> {
    return bucketTrunc === 'hour'
      ? this.getHourlyTimeseries(workspaceId, from, to, filters)
      : this.getDailyTimeseries(workspaceId, from, to, filters);
  }

  private async getDailyTimeseries(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters
  ): Promise<TimeseriesRaw[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const monitorFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<TimeseriesRaw[]>(
      `
      WITH monitor_scope AS (
        SELECT m.id FROM monitors m WHERE m.workspace_id = $1 ${monitorFilter}
      ),
      ${this.dailyForScope(from, to)}
      SELECT
        (day::timestamp AT TIME ZONE 'UTC')                       AS bucket,
        region                                                    AS region,
        MIN(latency_min_ms)                                       AS min_ms,
        ROUND(SUM(latency_sum_ms)::numeric / NULLIF(SUM(latency_samples), 0))::bigint AS avg_ms,
        ${weightedLatencySql('latency_p95_ms')}                   AS max_ms,
        SUM(up_checks)                                            AS up_checks,
        SUM(down_checks) + SUM(timeout_checks)                    AS down_checks,
        SUM(total_checks)                                         AS total_checks
      FROM daily
      GROUP BY day, region
      ORDER BY day ASC
      `,
      params
    );
  }

  private async getHourlyTimeseries(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters
  ): Promise<TimeseriesRaw[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const monitorFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<TimeseriesRaw[]>(
      `
      SELECT
        DATE_TRUNC('hour', c.checked_at)                                         AS bucket,
        c.region                                                                 AS region,
        -- Only responses that came back, like the rollups.
        ROUND(MIN(c.latency_ms) FILTER (WHERE c.status IN ('up', 'degraded')))::bigint AS min_ms,
        ROUND(AVG(c.latency_ms) FILTER (WHERE c.status IN ('up', 'degraded')))::bigint AS avg_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY c.latency_ms)
          FILTER (WHERE c.status IN ('up', 'degraded') AND c.latency_ms IS NOT NULL))::bigint AS max_ms,
        COUNT(*) FILTER (WHERE c.status = 'up')                                  AS up_checks,
        COUNT(*) FILTER (WHERE c.status IN ('down', 'timeout'))                   AS down_checks,
        COUNT(*)                                                                 AS total_checks
      FROM checks c
      JOIN monitors m ON m.id = c.monitor_id
      WHERE m.workspace_id = $1
        AND c.checked_at >= $2::timestamptz
        AND c.checked_at < $3::timestamptz
        ${monitorFilter}
      GROUP BY bucket, c.region
      ORDER BY bucket ASC
      `,
      params
    );
  }

  /**
   * Усі GROUP BY-розбивки одним пакетом запитів. Розподіли лежать у добових
   * jsonb-мапах і сумуються тут; `leastReliable` рахується з інцидентів.
   */
  async getBreakdowns(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters = {}
  ): Promise<BreakdownRawGroups> {
    // Shared scope params: $1 workspace, $2 from, $3 to, [$4+ filters].
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const f = this.monitorFilterSql(params, filters);
    const scopeCte = `
      WITH monitor_scope AS (
        SELECT m.id, m.name FROM monitors m WHERE m.workspace_id = $1 ${f}
      ),
      ${this.dailyForScope(from, to)}`;

    const [
      byRegion,
      byCheckStatus,
      byStatusCode,
      leastReliable,
      slowest,
      failureReasons,
      latencyDistribution,
    ] = await Promise.all([
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte}
        SELECT
          region AS key,
          region AS label,
          SUM(total_checks) AS count,
          SUM(down_checks) + SUM(timeout_checks) AS down_count,
          ${weightedLatencySql('latency_p95_ms')} AS p95_ms
        FROM daily
        GROUP BY region
        HAVING SUM(total_checks) > 0
        ORDER BY count DESC
        `,
        params
      ),
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte},
        totals AS (
          SELECT
            SUM(up_checks)       AS up,
            SUM(down_checks)     AS down,
            SUM(degraded_checks) AS degraded,
            SUM(timeout_checks)  AS timeout
          FROM daily
        )
        SELECT key, label, count FROM (
          SELECT 'up' AS key, 'up' AS label, up AS count FROM totals
          UNION ALL SELECT 'down', 'down', down FROM totals
          UNION ALL SELECT 'degraded', 'degraded', degraded FROM totals
          UNION ALL SELECT 'timeout', 'timeout', timeout FROM totals
        ) statuses
        WHERE count > 0
        ORDER BY count DESC
        `,
        params
      ),
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte},
        codes AS (${buildJsonbBreakdownSql('status_code_counts')})
        SELECT bucket_key AS key, bucket_key AS label, bucket_count AS count
        FROM codes
        ORDER BY count DESC
        LIMIT 10
        `,
        params
      ),
      // Least reliable: monitors ranked by incident downtime in range (count = seconds).
      this.incidentRepo.query<BreakdownRaw[]>(
        `
        SELECT m.id AS key, m.name AS label,
          COALESCE(SUM(GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(COALESCE(i.resolved_at, now()), $3::timestamptz)
              - GREATEST(i.started_at, $2::timestamptz)
          )))) FILTER (WHERE i.id IS NOT NULL), 0)::bigint AS count,
          COUNT(i.id) AS down_count
        FROM monitors m
        LEFT JOIN incidents i ON i.monitor_id = m.id
          AND i.started_at < $3::timestamptz
          AND COALESCE(i.resolved_at, now()) > $2::timestamptz
        WHERE m.workspace_id = $1 ${f}
        GROUP BY m.id, m.name
        HAVING COALESCE(SUM(GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(COALESCE(i.resolved_at, now()), $3::timestamptz)
              - GREATEST(i.started_at, $2::timestamptz)
          )))) FILTER (WHERE i.id IS NOT NULL), 0) > 0
        ORDER BY count DESC
        LIMIT 8
        `,
        params
      ),
      // Slowest: monitors ranked by p95 latency of successful checks (count = ms).
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte}
        SELECT
          ms.id AS key,
          ms.name AS label,
          ${weightedLatencySql('latency_p95_ms')} AS count
        FROM daily d
        JOIN monitor_scope ms ON ms.id = d.monitor_id
        GROUP BY ms.id, ms.name
        HAVING SUM(latency_samples) > 0
        ORDER BY count DESC NULLS LAST
        LIMIT 8
        `,
        params
      ),
      // Top failure reasons: categorized error of non-up checks (count = checks).
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte},
        reasons AS (${buildJsonbBreakdownSql('failure_reason_counts')})
        SELECT bucket_key AS key, bucket_key AS label, bucket_count AS count
        FROM reasons
        ORDER BY count DESC
        LIMIT 10
        `,
        params
      ),
      // Response-time distribution: histogram of successful check latency (count = checks).
      this.checkRepo.query<BreakdownRaw[]>(
        `
        ${scopeCte},
        buckets AS (${buildJsonbBreakdownSql('latency_bucket_counts')})
        SELECT bucket_key AS key, bucket_key AS label, bucket_count AS count
        FROM buckets
        ORDER BY CASE bucket_key
          WHEN '<200 ms' THEN 1
          WHEN '200–500 ms' THEN 2
          WHEN '500 ms – 1 s' THEN 3
          WHEN '1–3 s' THEN 4
          ELSE 5
        END
        `,
        params
      ),
    ]);

    return {
      byRegion,
      byCheckStatus,
      byStatusCode,
      leastReliable,
      slowest,
      failureReasons,
      latencyDistribution,
    };
  }
}
