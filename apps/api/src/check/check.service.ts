import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { buildDailySourceSql, CheckOrm, MonitorOrm, weightedLatencySql } from '@statter/database';
import { MoreThan, Repository } from 'typeorm';
import {
  alignRangeToUtcDays,
  checkHistorySource,
  isSubDayRange,
  uptimeWindowParams,
} from '../core/lib/check-history-window';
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

interface ChartRow {
  bucket: Date;
  region: string;
  min_ms: string | null;
  avg_ms: string | null;
  max_ms: string | null;
  total_checks: string;
  up_checks: string;
}

export interface PhaseStatsRaw {
  phase: string;
  avg_ms: string | null;
  min_ms: string | null;
  max_ms: string | null;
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

  /**
   * Monitor page data from hybrid daily aggregates; hourly buckets use raw checks.
   */
  async getStats(monitorId: string, from: Date, to: Date): Promise<MonitorStatsResponse> {
    const range = alignRangeToUtcDays({ from, to });
    const bucketTrunc = isSubDayRange(range.from, range.to) ? 'hour' : 'day';
    const fromIso = range.from.toISOString();
    const toIso = range.to.toISOString();
    const dailySql = buildDailySourceSql({
      scope: 'src.monitor_id = $1::uuid',
      from: '$2',
      to: '$3',
      source: checkHistorySource(range.from, range.to),
    });

    const [aggregateRow] = await this.checkRepo.query<
      Array<{
        min_ms: string | null;
        avg_ms: string | null;
        max_ms: string | null;
        total_checks: string | null;
        up_checks: string | null;
        down_checks: string | null;
        timeout_checks: string | null;
        degraded_checks: string | null;
        uptime_pct: string | null;
        downtime_minutes: string | null;
      }>
    >(
      `
      WITH ${dailySql}
      SELECT
        -- Only successful responses: error latencies would skew this.
        MIN(latency_min_ms)::bigint                                                    AS min_ms,
        ROUND(SUM(latency_sum_ms)::numeric / NULLIF(SUM(latency_samples), 0))::bigint   AS avg_ms,
        ${weightedLatencySql('latency_p95_ms')}                                         AS max_ms,
        SUM(total_checks)                                                               AS total_checks,
        SUM(up_checks)                                                                  AS up_checks,
        SUM(down_checks)                                                                AS down_checks,
        SUM(timeout_checks)                                                             AS timeout_checks,
        SUM(degraded_checks)                                                            AS degraded_checks,
        -- Time-weighted, and "not up" counts as down here (SLO counts degraded apart).
        ROUND(COALESCE(
          (SUM(observed_seconds) - SUM(down_seconds) - SUM(degraded_seconds))
            / NULLIF(SUM(observed_seconds), 0) * 100,
          100
        ), 2) AS uptime_pct,
        ROUND(COALESCE((SUM(down_seconds) + SUM(degraded_seconds)) / 60, 0), 1) AS downtime_minutes
      FROM daily
      `,
      [monitorId, fromIso, toIso]
    );

    const chartRows =
      bucketTrunc === 'day'
        ? await this.checkRepo.query<ChartRow[]>(
            `
      WITH ${dailySql}
      SELECT
        (day::timestamp AT TIME ZONE 'UTC')                                            AS bucket,
        region,
        MIN(latency_min_ms)::bigint                                                    AS min_ms,
        ROUND(SUM(latency_sum_ms)::numeric / NULLIF(SUM(latency_samples), 0))::bigint   AS avg_ms,
        ${weightedLatencySql('latency_p95_ms')}                                         AS max_ms,
        SUM(total_checks)                                                               AS total_checks,
        SUM(up_checks)                                                                  AS up_checks
      FROM daily
      GROUP BY day, region
      ORDER BY day ASC
      `,
            [monitorId, fromIso, toIso]
          )
        : await this.checkRepo.query<ChartRow[]>(
            `
      SELECT
        DATE_TRUNC('hour', checked_at)                                                  AS bucket,
        region,
        ROUND(MIN(latency_ms) FILTER (WHERE status IN ('up', 'degraded')))::bigint       AS min_ms,
        ROUND(AVG(latency_ms) FILTER (WHERE status IN ('up', 'degraded')))::bigint       AS avg_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)
          FILTER (WHERE status IN ('up', 'degraded') AND latency_ms IS NOT NULL))::bigint AS max_ms,
        COUNT(*)                                                                         AS total_checks,
        COUNT(*) FILTER (WHERE status = 'up')                                           AS up_checks
      FROM checks
      WHERE monitor_id = $1::uuid
        AND checked_at >= $2::timestamptz
        AND checked_at < $3::timestamptz
      GROUP BY bucket, region
      ORDER BY bucket ASC
      `,
            [monitorId, fromIso, toIso]
          );

    // The 30-day bar has its own window, independent of the chart range.
    const dailyRows = await this.checkRepo.query<
      Array<{ day: Date; uptime_pct: string | null; total_checks: string }>
    >(
      `
      WITH ${buildDailySourceSql({
        scope: 'src.monitor_id = $1::uuid',
        from: '$2',
        to: '$3',
        source: 'hybrid',
      })}
      SELECT
        (day::timestamp AT TIME ZONE 'UTC') AS day,
        ROUND(
          SUM(up_checks)::numeric / NULLIF(SUM(total_checks)::numeric, 0) * 100,
          2
        ) AS uptime_pct,
        SUM(total_checks) AS total_checks
      FROM daily
      GROUP BY day
      ORDER BY day ASC
      `,
      [monitorId, ...uptimeWindowParams()]
    );

    const chart: ChartBucket[] = chartRows.map((r) => ({
      bucket: r.bucket.toISOString(),
      region: r.region,
      minMs: r.min_ms !== null ? Number(r.min_ms) : null,
      avgMs: r.avg_ms !== null ? Number(r.avg_ms) : null,
      maxMs: r.max_ms !== null ? Number(r.max_ms) : null,
      totalChecks: Number(r.total_checks),
      upChecks: Number(r.up_checks),
    }));

    const dailyUptime: DailyUptimeBar[] = dailyRows.map((r) => ({
      day: r.day.toISOString(),
      uptimePct: r.uptime_pct !== null ? Number(r.uptime_pct) : 100,
      totalChecks: Number(r.total_checks),
    }));

    return {
      uptimePct: aggregateRow.uptime_pct !== null ? Number(aggregateRow.uptime_pct) : 100,
      downtimeMinutes:
        aggregateRow.downtime_minutes !== null ? Number(aggregateRow.downtime_minutes) : 0,
      minMs: aggregateRow.min_ms !== null ? Number(aggregateRow.min_ms) : null,
      avgMs: aggregateRow.avg_ms !== null ? Number(aggregateRow.avg_ms) : null,
      maxMs: aggregateRow.max_ms !== null ? Number(aggregateRow.max_ms) : null,
      totalChecks: Number(aggregateRow.total_checks ?? 0),
      upChecks: Number(aggregateRow.up_checks ?? 0),
      downChecks: Number(aggregateRow.down_checks ?? 0),
      timeoutChecks: Number(aggregateRow.timeout_checks ?? 0),
      degradedChecks: Number(aggregateRow.degraded_checks ?? 0),
      chart,
      dailyUptime,
    };
  }

  /**
   * Per-phase latency stats from raw checks (not aggregated).
   */
  async getPhaseStats(monitorId: string, from: Date, to: Date): Promise<PhaseStatsRaw[]> {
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
        ROUND(MIN(value_ms))::bigint                                             AS min_ms,
        ROUND(AVG(value_ms))::bigint                                              AS avg_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY value_ms))::bigint      AS max_ms,
        COUNT(value_ms)                                                            AS samples,
        ROUND(AVG(latency_ms))::bigint                                             AS avg_total_ms
      FROM phase_samples
      WHERE value_ms IS NOT NULL
      GROUP BY phase
      `,
      [monitorId, from.toISOString(), to.toISOString()]
    );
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
