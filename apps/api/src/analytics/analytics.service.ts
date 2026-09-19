import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CheckOrm, IncidentOrm, MonitorOrm } from '@statter/database';
import { Repository } from 'typeorm';

export interface AnalyticsFilters {
  projectId?: string;
  monitorId?: string;
  domain?: string;
}

export interface SloRawRow {
  monitor_id: string;
  monitor_name: string;
  project_id: string;
  slo_target_pct: string | number;
  total_seconds: string | number;
  down_seconds: string | number;
}

export interface IncidentAggregateRaw {
  total_incidents: string | number;
  open_incidents: string | number;
  resolved_incidents: string | number;
  mttr_seconds: string | number | null;
  mtbf_seconds: string | number | null;
}

export interface IncidentTrendRaw {
  bucket: string;
  incident_count: string | number;
}

export interface TimeseriesRaw {
  bucket: string;
  region: string;
  avg_ms: string | number | null;
  p50_ms: string | number | null;
  p75_ms: string | number | null;
  p90_ms: string | number | null;
  p95_ms: string | number | null;
  p99_ms: string | number | null;
  up_checks: string | number;
  down_checks: string | number;
  total_checks: string | number;
}

export interface BreakdownRaw {
  key: string | null;
  label: string | null;
  count: string | number;
  down_count?: string | number;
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

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(CheckOrm) private readonly checkRepo: Repository<CheckOrm>,
    @InjectRepository(IncidentOrm) private readonly incidentRepo: Repository<IncidentOrm>,
    @InjectRepository(MonitorOrm) private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  /**
   * Append monitor-scope filters (project / monitor / domain) to a params array
   * and return the matching SQL, using dynamic `$n` positions so callers don't
   * hardcode indices. `alias` is the monitors table alias in the query.
   */
  private monitorFilterSql(
    params: unknown[],
    filters: AnalyticsFilters,
    alias = 'm'
  ): string {
    let sql = '';
    if (filters.projectId) {
      params.push(filters.projectId);
      sql += ` AND ${alias}.project_id = $${params.length}`;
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

  /**
   * Per-monitor uptime numbers для періоду.
   * Використовуємо той самий "LEAD window" підхід, що й у MonitorService.getUptime30dBatch —
   * так покриваємо періоди між чеками, а не рахуємо кількість "погана / загалом".
   */
  async getSloRows(
    workspaceId: string,
    from: Date,
    to: Date,
    limit: number,
    filters: AnalyticsFilters = {}
  ): Promise<SloRawRow[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString(), limit];
    const projectFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<SloRawRow[]>(
      `
      WITH monitor_scope AS (
        SELECT m.id, m.name, m.project_id, m.slo_target_pct
        FROM monitors m
        WHERE m.workspace_id = $1
          ${projectFilter}
      ),
      period_checks AS (
        SELECT
          c.monitor_id,
          c.status,
          c.checked_at,
          LEAD(c.checked_at) OVER (
            PARTITION BY c.monitor_id ORDER BY c.checked_at
          ) AS next_checked_at
        FROM checks c
        WHERE c.monitor_id IN (SELECT id FROM monitor_scope)
          AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz
      ),
      aggregated AS (
        SELECT
          monitor_id,
          COALESCE(SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at))), 0) AS total_seconds,
          COALESCE(
            SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at)))
              FILTER (WHERE status IN ('down', 'timeout')),
            0
          ) AS down_seconds
        FROM period_checks
        WHERE next_checked_at IS NOT NULL
        GROUP BY monitor_id
      )
      SELECT
        ms.id AS monitor_id,
        ms.name AS monitor_name,
        ms.project_id AS project_id,
        ms.slo_target_pct AS slo_target_pct,
        COALESCE(a.total_seconds, 0) AS total_seconds,
        COALESCE(a.down_seconds, 0) AS down_seconds
      FROM monitor_scope ms
      LEFT JOIN aggregated a ON a.monitor_id = ms.id
      ORDER BY (ms.slo_target_pct - CASE
          WHEN COALESCE(a.total_seconds, 0) > 0
            THEN (1 - a.down_seconds::float / a.total_seconds) * 100
          ELSE 100
        END) DESC
      LIMIT $4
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
    const params: unknown[] = [
      workspaceId,
      from.toISOString(),
      to.toISOString(),
      bucketInterval,
    ];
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
   * Latency / обсяг чеків по бакетах часу і регіонах для всього воркспейсу.
   * Той самий підхід, що й CheckService.getStats() chart-запит, але scope = всі монітори воркспейсу.
   * Один набір даних живить усі 3 метрики графіка (latency / uptime / volume).
   */
  async getTimeseries(
    workspaceId: string,
    from: Date,
    to: Date,
    bucketTrunc: 'hour' | 'day',
    filters: AnalyticsFilters = {}
  ): Promise<TimeseriesRaw[]> {
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString(), bucketTrunc];
    const projectFilter = this.monitorFilterSql(params, filters);

    return this.checkRepo.query<TimeseriesRaw[]>(
      `
      SELECT
        DATE_TRUNC($4, c.checked_at)                                            AS bucket,
        c.region                                                                AS region,
        ROUND(AVG(c.latency_ms))::bigint                                        AS avg_ms,
        ROUND(percentile_cont(0.50) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS p50_ms,
        ROUND(percentile_cont(0.75) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS p75_ms,
        ROUND(percentile_cont(0.90) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS p90_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS p95_ms,
        ROUND(percentile_cont(0.99) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS p99_ms,
        COUNT(*) FILTER (WHERE c.status = 'up')                                 AS up_checks,
        COUNT(*) FILTER (WHERE c.status IN ('down', 'timeout'))                 AS down_checks,
        COUNT(*)                                                                 AS total_checks
      FROM checks c
      JOIN monitors m ON m.id = c.monitor_id
      WHERE m.workspace_id = $1
        AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz
        ${projectFilter}
      GROUP BY bucket, c.region
      ORDER BY bucket ASC
      `,
      params
    );
  }

  /**
   * Усі GROUP BY-розбивки для карток аналітики одним пакетом запитів.
   * down_count рахує down+timeout (узгоджено з SLO-підходом).
   */
  async getBreakdowns(
    workspaceId: string,
    from: Date,
    to: Date,
    filters: AnalyticsFilters = {}
  ): Promise<BreakdownRawGroups> {
    // Shared scope params: $1 workspace, $2 from, $3 to, [$4+ filters]. Every
    // query below joins monitors as `m`, so one filter clause covers them all.
    const params: unknown[] = [workspaceId, from.toISOString(), to.toISOString()];
    const f = this.monitorFilterSql(params, filters);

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
        SELECT c.region AS key, c.region AS label,
          COUNT(*) AS count,
          COUNT(*) FILTER (WHERE c.status IN ('down', 'timeout')) AS down_count
        FROM checks c
        JOIN monitors m ON m.id = c.monitor_id
        WHERE m.workspace_id = $1
          AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz ${f}
        GROUP BY c.region
        ORDER BY count DESC
        `,
        params
      ),
      this.checkRepo.query<BreakdownRaw[]>(
        `
        SELECT c.status AS key, c.status AS label, COUNT(*) AS count
        FROM checks c
        JOIN monitors m ON m.id = c.monitor_id
        WHERE m.workspace_id = $1
          AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz ${f}
        GROUP BY c.status
        ORDER BY count DESC
        `,
        params
      ),
      this.checkRepo.query<BreakdownRaw[]>(
        `
        SELECT
          COALESCE(c.status_code::text, 'n/a') AS key,
          COALESCE(c.status_code::text, 'n/a') AS label,
          COUNT(*) AS count
        FROM checks c
        JOIN monitors m ON m.id = c.monitor_id
        WHERE m.workspace_id = $1
          AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz ${f}
        GROUP BY COALESCE(c.status_code::text, 'n/a')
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
        SELECT m.id AS key, m.name AS label,
          ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY c.latency_ms))::bigint AS count
        FROM monitors m
        JOIN checks c ON c.monitor_id = m.id
          AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz
          AND c.latency_ms IS NOT NULL
          AND c.status IN ('up', 'degraded')
        WHERE m.workspace_id = $1 ${f}
        GROUP BY m.id, m.name
        ORDER BY count DESC NULLS LAST
        LIMIT 8
        `,
        params
      ),
      // Top failure reasons: categorized error of non-up checks (count = checks).
      this.checkRepo.query<BreakdownRaw[]>(
        `
        SELECT reason AS key, reason AS label, COUNT(*) AS count
        FROM (
          SELECT CASE
            WHEN c.status = 'timeout' THEN 'Timeout'
            WHEN c.error_message ILIKE '%timeout%' OR c.error_message ILIKE '%ETIMEDOUT%' THEN 'Timeout'
            WHEN c.error_message ILIKE '%certificate%' OR c.error_message ILIKE '%TLS%' OR c.error_message ILIKE '%SSL%' THEN 'TLS / certificate'
            WHEN c.error_message ILIKE '%ENOTFOUND%' OR c.error_message ILIKE '%getaddrinfo%' OR c.error_message ILIKE '%DNS%' THEN 'DNS'
            WHEN c.error_message ILIKE '%ECONNREFUSED%' OR c.error_message ILIKE '%refused%' THEN 'Connection refused'
            WHEN c.status_code >= 500 THEN '5xx server error'
            WHEN c.status_code >= 400 THEN '4xx client error'
            WHEN c.status = 'degraded' THEN 'Degraded'
            WHEN c.error_message IS NOT NULL THEN 'Other error'
            ELSE 'Down'
          END AS reason
          FROM checks c
          JOIN monitors m ON m.id = c.monitor_id
          WHERE m.workspace_id = $1
            AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz
            AND c.status <> 'up' ${f}
        ) sub
        GROUP BY reason
        ORDER BY count DESC
        LIMIT 10
        `,
        params
      ),
      // Response-time distribution: histogram of successful check latency (count = checks).
      this.checkRepo.query<BreakdownRaw[]>(
        `
        SELECT bucket AS key, bucket AS label, COUNT(*) AS count
        FROM (
          SELECT
            CASE
              WHEN c.latency_ms < 200 THEN '<200 ms'
              WHEN c.latency_ms < 500 THEN '200–500 ms'
              WHEN c.latency_ms < 1000 THEN '500 ms – 1 s'
              WHEN c.latency_ms < 3000 THEN '1–3 s'
              ELSE '3 s+'
            END AS bucket,
            CASE
              WHEN c.latency_ms < 200 THEN 1
              WHEN c.latency_ms < 500 THEN 2
              WHEN c.latency_ms < 1000 THEN 3
              WHEN c.latency_ms < 3000 THEN 4
              ELSE 5
            END AS ord
          FROM checks c
          JOIN monitors m ON m.id = c.monitor_id
          WHERE m.workspace_id = $1
            AND c.checked_at BETWEEN $2::timestamptz AND $3::timestamptz
            AND c.latency_ms IS NOT NULL
            AND c.status IN ('up', 'degraded') ${f}
        ) sub
        GROUP BY bucket, ord
        ORDER BY ord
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
