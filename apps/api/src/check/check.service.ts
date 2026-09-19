import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { CheckOrm, MonitorOrm } from '@statter/database';
import { MoreThan, Repository } from 'typeorm';
import { CreateCheckResultDto } from './dto/request/create-check-result.dto';
import {
  CHECK_RESULT_INGESTED_EVENT,
  CheckRealtimeMonitorSnapshot,
} from './events/check-result-ingested.event';
import type {
  ChartBucket,
  DailyUptimeBar,
  MonitorStatsResponse,
} from './dto/response/monitor-stats-response.dto';

/** Raw phase aggregation row, straight out of Postgres. */
export interface PhaseStatsRaw {
  phase: string;
  avg_ms: string | null;
  p50_ms: string | null;
  p95_ms: string | null;
  p99_ms: string | null;
  samples: string;
  avg_total_ms: string | null;
}

@Injectable()
export class CheckService {
  constructor(
    @InjectRepository(CheckOrm)
    private readonly checkRepo: Repository<CheckOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>,
    private readonly eventEmitter: EventEmitter2
  ) {}

  async findManyByMonitorId(monitorId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [data, total] = await this.checkRepo.findAndCount({
      where: { monitorId },
      order: { checkedAt: 'DESC' },
      skip,
      take: limit,
    });

    return {
      data,
      meta: {
        page,
        perPage: limit,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findLatestByMonitorId(monitorId: string) {
    return await this.checkRepo.findOne({
      where: { monitorId },
      order: { checkedAt: 'DESC' },
    });
  }

  async findRecentByMonitorId(monitorId: string, days: number, limit: number) {
    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    return await this.checkRepo.find({
      where: {
        monitorId,
        checkedAt: MoreThan(fromDate),
      },
      order: { checkedAt: 'DESC' },
      take: limit,
    });
  }

  async getStats(monitorId: string, from: Date, to: Date): Promise<MonitorStatsResponse> {
    const spanMs = to.getTime() - from.getTime();
    const bucketTrunc = spanMs <= 2 * 24 * 60 * 60 * 1000 ? 'hour' : 'day';
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    const [aggregateRow] = await this.checkRepo.query<
      Array<{
        avg_ms: string | null;
        p50_ms: string | null;
        p75_ms: string | null;
        p90_ms: string | null;
        p95_ms: string | null;
        p99_ms: string | null;
        total_checks: string;
        up_checks: string;
        down_checks: string;
        timeout_checks: string;
        degraded_checks: string;
        uptime_pct: string | null;
        downtime_minutes: string | null;
      }>
    >(
      `
      WITH period_checks AS (
        SELECT
          status,
          latency_ms,
          checked_at,
          LEAD(checked_at) OVER (ORDER BY checked_at) AS next_checked_at
        FROM checks
        WHERE monitor_id = $1
          AND checked_at >= $2
          AND checked_at <= $3
      ),
      latency_stats AS (
        SELECT
          -- Response-time metrics only over successful responses; error/timeout
          -- latencies would otherwise skew (or, for null-latency timeouts, be dropped).
          ROUND(AVG(latency_ms) FILTER (WHERE status IN ('up', 'degraded')))::bigint                  AS avg_ms,
          ROUND(percentile_cont(0.50) WITHIN GROUP (ORDER BY latency_ms)
            FILTER (WHERE status IN ('up', 'degraded')))::bigint                                       AS p50_ms,
          ROUND(percentile_cont(0.75) WITHIN GROUP (ORDER BY latency_ms)
            FILTER (WHERE status IN ('up', 'degraded')))::bigint                                       AS p75_ms,
          ROUND(percentile_cont(0.90) WITHIN GROUP (ORDER BY latency_ms)
            FILTER (WHERE status IN ('up', 'degraded')))::bigint                                       AS p90_ms,
          ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)
            FILTER (WHERE status IN ('up', 'degraded')))::bigint                                       AS p95_ms,
          ROUND(percentile_cont(0.99) WITHIN GROUP (ORDER BY latency_ms)
            FILTER (WHERE status IN ('up', 'degraded')))::bigint                                       AS p99_ms,
          COUNT(*)                                                                                     AS total_checks,
          COUNT(*) FILTER (WHERE status = 'up')                                                       AS up_checks,
          COUNT(*) FILTER (WHERE status = 'down')                                                     AS down_checks,
          COUNT(*) FILTER (WHERE status = 'timeout')                                                  AS timeout_checks,
          COUNT(*) FILTER (WHERE status = 'degraded')                                                 AS degraded_checks
        FROM period_checks
      ),
      uptime_calc AS (
        SELECT
          ROUND(
            COALESCE(
              SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at))) FILTER (WHERE status = 'up')::numeric
                / NULLIF(SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at)))::numeric, 0) * 100,
              100
            ), 2
          ) AS uptime_pct,
          ROUND(
            COALESCE(
              SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at))) FILTER (WHERE status != 'up')::numeric / 60,
              0
            ), 1
          ) AS downtime_minutes
        FROM period_checks
        WHERE next_checked_at IS NOT NULL
      )
      SELECT ls.*, uc.uptime_pct, uc.downtime_minutes
      FROM latency_stats ls, uptime_calc uc
      `,
      [monitorId, fromIso, toIso]
    );

    const chartRows = await this.checkRepo.query<
      Array<{
        bucket: string;
        region: string;
        avg_ms: string | null;
        p95_ms: string | null;
        total_checks: string;
        up_checks: string;
      }>
    >(
      `
      SELECT
        DATE_TRUNC($4, checked_at)                                                      AS bucket,
        region,
        ROUND(AVG(latency_ms))::bigint                                                  AS avg_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms))::bigint         AS p95_ms,
        COUNT(*)                                                                         AS total_checks,
        COUNT(*) FILTER (WHERE status = 'up')                                           AS up_checks
      FROM checks
      WHERE monitor_id = $1
        AND checked_at >= $2
        AND checked_at <= $3
        AND latency_ms IS NOT NULL
        AND status IN ('up', 'degraded')
      GROUP BY bucket, region
      ORDER BY bucket ASC
      `,
      [monitorId, fromIso, toIso, bucketTrunc]
    );

    const dailyRows = await this.checkRepo.query<
      Array<{ day: string; uptime_pct: string; total_checks: string }>
    >(
      `
      SELECT
        DATE_TRUNC('day', checked_at) AS day,
        ROUND(
          COUNT(*) FILTER (WHERE status = 'up')::numeric
            / NULLIF(COUNT(*)::numeric, 0) * 100,
          2
        ) AS uptime_pct,
        COUNT(*) AS total_checks
      FROM checks
      WHERE monitor_id = $1
        AND checked_at > NOW() - INTERVAL '30 days'
      GROUP BY day
      ORDER BY day ASC
      `,
      [monitorId]
    );

    const chart: ChartBucket[] = chartRows.map((r) => ({
      bucket: new Date(r.bucket).toISOString(),
      region: r.region,
      avgMs: r.avg_ms !== null ? Number(r.avg_ms) : null,
      p95Ms: r.p95_ms !== null ? Number(r.p95_ms) : null,
      totalChecks: Number(r.total_checks),
      upChecks: Number(r.up_checks),
    }));

    const dailyUptime: DailyUptimeBar[] = dailyRows.map((r) => ({
      day: new Date(r.day).toISOString(),
      uptimePct: Number(r.uptime_pct),
      totalChecks: Number(r.total_checks),
    }));

    return {
      uptimePct: aggregateRow.uptime_pct !== null ? Number(aggregateRow.uptime_pct) : 100,
      downtimeMinutes:
        aggregateRow.downtime_minutes !== null ? Number(aggregateRow.downtime_minutes) : 0,
      avgMs: aggregateRow.avg_ms !== null ? Number(aggregateRow.avg_ms) : null,
      p50Ms: aggregateRow.p50_ms !== null ? Number(aggregateRow.p50_ms) : null,
      p75Ms: aggregateRow.p75_ms !== null ? Number(aggregateRow.p75_ms) : null,
      p90Ms: aggregateRow.p90_ms !== null ? Number(aggregateRow.p90_ms) : null,
      p95Ms: aggregateRow.p95_ms !== null ? Number(aggregateRow.p95_ms) : null,
      p99Ms: aggregateRow.p99_ms !== null ? Number(aggregateRow.p99_ms) : null,
      totalChecks: Number(aggregateRow.total_checks),
      upChecks: Number(aggregateRow.up_checks),
      downChecks: Number(aggregateRow.down_checks),
      timeoutChecks: Number(aggregateRow.timeout_checks),
      degradedChecks: Number(aggregateRow.degraded_checks),
      chart,
      dailyUptime,
    };
  }

  /**
   * Per-phase latency for one monitor. Every phase gets its own percentiles,
   * so a slow TLS handshake is distinguishable from a slow application.
   */
  async getPhaseStats(
    monitorId: string,
    from: Date,
    to: Date
  ): Promise<PhaseStatsRaw[]> {
    return this.checkRepo.query<PhaseStatsRaw[]>(
      `
      WITH phase_samples AS (
        SELECT unnest(ARRAY['dns', 'tcp', 'tls', 'ttfb', 'transfer'])            AS phase,
               unnest(ARRAY[dns_ms, tcp_ms, tls_ms, ttfb_ms, transfer_ms])       AS value_ms,
               latency_ms
        FROM checks
        WHERE monitor_id = $1
          AND checked_at BETWEEN $2::timestamptz AND $3::timestamptz
          AND status IN ('up', 'degraded')
          -- Only checks that actually measured phases; TCP/PING/DNS leave them null.
          AND (dns_ms IS NOT NULL OR tcp_ms IS NOT NULL OR ttfb_ms IS NOT NULL)
      )
      SELECT
        phase,
        ROUND(AVG(value_ms))::bigint                                              AS avg_ms,
        ROUND(percentile_cont(0.50) WITHIN GROUP (ORDER BY value_ms))::bigint      AS p50_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY value_ms))::bigint      AS p95_ms,
        ROUND(percentile_cont(0.99) WITHIN GROUP (ORDER BY value_ms))::bigint      AS p99_ms,
        COUNT(value_ms)                                                            AS samples,
        ROUND(AVG(latency_ms))::bigint                                             AS avg_total_ms
      FROM phase_samples
      WHERE value_ms IS NOT NULL
      GROUP BY phase
      `,
      [monitorId, from.toISOString(), to.toISOString()]
    );
  }

  async getUptime30dBatch(monitorIds: string[]): Promise<Map<string, number>> {
    if (monitorIds.length === 0) return new Map();

    const rows = await this.checkRepo.query<Array<{ monitor_id: string; uptime_pct: string }>>(
      `
      WITH period_checks AS (
        SELECT
          monitor_id,
          status,
          checked_at,
          LEAD(checked_at) OVER (PARTITION BY monitor_id ORDER BY checked_at) AS next_checked_at
        FROM checks
        WHERE monitor_id = ANY($1::uuid[])
          AND checked_at > NOW() - INTERVAL '30 days'
      )
      SELECT
        monitor_id,
        ROUND(
          COALESCE(
            SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at))) FILTER (WHERE status = 'up')::numeric
              / NULLIF(SUM(EXTRACT(EPOCH FROM (next_checked_at - checked_at)))::numeric, 0) * 100,
            100
          ), 2
        ) AS uptime_pct
      FROM period_checks
      WHERE next_checked_at IS NOT NULL
      GROUP BY monitor_id
      `,
      [monitorIds]
    );

    return new Map(rows.map((r) => [r.monitor_id, Number(r.uptime_pct)]));
  }

  async ingestCheckResult(payload: CreateCheckResultDto, monitor: MonitorOrm) {
    const checkedAt = new Date(payload.checkedAt);

    const check = await this.checkRepo.save({
      monitorId: payload.monitorId,
      checkedAt,
      status: payload.status,
      statusCode: payload.statusCode,
      latencyMs: payload.latencyMs,
      region: payload.region,
      responseSizeBytes: payload.responseSizeBytes,
      errorMessage: payload.errorMessage,
      dnsMs: payload.dnsMs ?? null,
      tcpMs: payload.tcpMs ?? null,
      tlsMs: payload.tlsMs ?? null,
      ttfbMs: payload.ttfbMs ?? null,
      transferMs: payload.transferMs ?? null,
    });

    await this.monitorRepo.update(monitor.id, {
      lastCheckAt: checkedAt,
      lastStatus: payload.status,
      lastLatencyMs: payload.latencyMs ?? null,
      // Only overwrite SSL expiry when the checker actually reported one.
      ...(payload.sslExpiresAt ? { sslExpiresAt: new Date(payload.sslExpiresAt) } : {}),
    });

    const monitorSnapshot: CheckRealtimeMonitorSnapshot = {
      id: monitor.id,
      lastCheckAt: checkedAt,
      lastStatus: payload.status,
      lastLatencyMs: payload.latencyMs ?? null,
    };

    await this.eventEmitter.emitAsync(CHECK_RESULT_INGESTED_EVENT, {
      workspaceId: monitor.workspaceId,
      monitorId: monitor.id,
      check,
      monitor: monitorSnapshot,
      monitorEntity: {
        ...monitor,
        ...monitorSnapshot,
      },
      sslSnapshot: payload.sslSnapshot ?? null,
    });

    return {
      monitor: {
        ...monitor,
        ...monitorSnapshot,
      },
      check,
    };
  }
}
