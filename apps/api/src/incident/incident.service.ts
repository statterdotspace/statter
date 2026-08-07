import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CheckStatus, IncidentOrm, IncidentStatus, MonitorOrm } from '@statter/database';
import { Repository } from 'typeorm';
import { ListIncidentsParams, MonitorDailyUptimeRaw, MonitorPeriodStatRaw } from './types';


@Injectable()
export class IncidentService {
  constructor(
    @InjectRepository(IncidentOrm)
    private readonly incidentRepo: Repository<IncidentOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  async openIncident(monitor: MonitorOrm, cause: CheckStatus, startedAt: Date): Promise<IncidentOrm> {
    const incident = await this.incidentRepo.save({
      monitorId: monitor.id,
      workspaceId: monitor.workspaceId,
      status: IncidentStatus.OPEN,
      cause: cause as CheckStatus,
      startedAt,
    });

    await this.monitorRepo.update(monitor.id, {
      activeIncidentId: incident.id,
    });

    return incident;
  }

  async resolveIncident(incidentId: string, monitorId: string): Promise<void> {
    await this.incidentRepo.update(incidentId, {
      status: IncidentStatus.RESOLVED,
      resolvedAt: new Date(),
    });

    await this.monitorRepo.update(monitorId, {
      activeIncidentId: null,
    });
  }

  async findById(id: string) {
    return this.incidentRepo.findOne({
      where: { id },
      relations: ['monitor'],
    });
  }

  async findByIdAndMonitorId(id: string, monitorId: string) {
    return this.incidentRepo.findOne({
      where: { id, monitorId },
      relations: ['monitor'],
    });
  }

  async listByWorkspaceId(workspaceId: string, params: ListIncidentsParams) {
    const { page, perPage, sortOrder = 'DESC' } = params;
    const skip = (page - 1) * perPage;

    const query = this.incidentRepo
      .createQueryBuilder('incident')
      .innerJoinAndSelect('incident.monitor', 'monitor')
      .where('incident.workspaceId = :workspaceId', { workspaceId });

    if (params.monitorId) {
      query.andWhere('incident.monitorId = :monitorId', { monitorId: params.monitorId });
    }

    if (params.projectId) {
      query.andWhere('monitor.projectId = :projectId', { projectId: params.projectId });
    }

    if (params.status) {
      query.andWhere('incident.status = :status', { status: params.status });
    }

    if (params.search) {
      query.andWhere('monitor.name ILIKE :search', { search: `%${params.search}%` });
    }

    const [data, total] = await query
      .orderBy('incident.startedAt', sortOrder)
      .skip(skip)
      .take(perPage)
      .getManyAndCount();

    return {
      data,
      meta: {
        page,
        perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async updateConsecutiveCounters(
    monitorId: string,
    isUp: boolean
  ): Promise<{ consecutiveFailures: number; consecutiveSuccesses: number }> {
    if (isUp) {
      await this.monitorRepo
        .createQueryBuilder()
        .update()
        .set({
          consecutiveFailures: 0,
          consecutiveSuccesses: () => 'consecutive_successes + 1',
        })
        .where('id = :id', { id: monitorId })
        .execute();
    } else {
      await this.monitorRepo
        .createQueryBuilder()
        .update()
        .set({
          consecutiveSuccesses: 0,
          consecutiveFailures: () => 'consecutive_failures + 1',
        })
        .where('id = :id', { id: monitorId })
        .execute();
    }

    const monitor = await this.monitorRepo.findOneOrFail({ where: { id: monitorId } });
    return {
      consecutiveFailures: monitor.consecutiveFailures,
      consecutiveSuccesses: monitor.consecutiveSuccesses,
    };
  }

  /**
   * Per-period uptime/downtime report for a single monitor, derived from
   * incidents — the single source of truth for downtime across the whole page.
   * Downtime/longest/avg use each incident's duration clamped to the period
   * window (open incidents run up to now), so downtime = avg × count.
   */
  async getMonitorPeriodStats(monitorId: string): Promise<MonitorPeriodStatRaw[]> {
    return this.incidentRepo.query<MonitorPeriodStatRaw[]>(
      `
      WITH periods(label, ord, start_at) AS (
        VALUES
          ('Last 24 hours',  1, now() - interval '24 hours'),
          ('Last 7 days',    2, now() - interval '7 days'),
          ('Last 30 days',   3, now() - interval '30 days'),
          ('Last 90 days',   4, now() - interval '90 days'),
          ('Last 12 months', 5, now() - interval '12 months')
      ),
      inc AS (
        SELECT started_at, COALESCE(resolved_at, now()) AS ended_at
        FROM incidents
        WHERE monitor_id = $1
      )
      SELECT
        p.label,
        p.ord,
        EXTRACT(EPOCH FROM (now() - p.start_at))::bigint AS window_seconds,
        COUNT(i.started_at)::bigint AS incidents,
        COALESCE(SUM(
          GREATEST(0, EXTRACT(EPOCH FROM (LEAST(i.ended_at, now()) - GREATEST(i.started_at, p.start_at))))
        ) FILTER (WHERE i.started_at IS NOT NULL), 0)::bigint AS downtime_seconds,
        COALESCE(MAX(
          GREATEST(0, EXTRACT(EPOCH FROM (LEAST(i.ended_at, now()) - GREATEST(i.started_at, p.start_at))))
        ) FILTER (WHERE i.started_at IS NOT NULL), 0)::bigint AS longest_seconds,
        COALESCE(ROUND(AVG(
          GREATEST(0, EXTRACT(EPOCH FROM (LEAST(i.ended_at, now()) - GREATEST(i.started_at, p.start_at))))
        ) FILTER (WHERE i.started_at IS NOT NULL)), 0)::bigint AS avg_seconds
      FROM periods p
      LEFT JOIN inc i ON i.ended_at > p.start_at
      GROUP BY p.label, p.ord, p.start_at
      ORDER BY p.ord
      `,
      [monitorId]
    );
  }

  /**
   * Incident-based downtime for each of the last 30 days (same source as the
   * period report), used to render the 30-day uptime bar. The current day is
   * clamped to now() so an in-progress day isn't treated as a full 24h.
   */
  async getMonitorDailyUptime(monitorId: string): Promise<MonitorDailyUptimeRaw[]> {
    return this.incidentRepo.query<MonitorDailyUptimeRaw[]>(
      `
      WITH days AS (
        SELECT generate_series(
          date_trunc('day', now()) - interval '29 days',
          date_trunc('day', now()),
          interval '1 day'
        ) AS day
      ),
      inc AS (
        SELECT started_at, COALESCE(resolved_at, now()) AS ended_at
        FROM incidents
        WHERE monitor_id = $1
      )
      SELECT
        d.day,
        EXTRACT(EPOCH FROM (LEAST(d.day + interval '1 day', now()) - d.day))::bigint AS day_seconds,
        COALESCE(SUM(
          GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(i.ended_at, d.day + interval '1 day', now()) - GREATEST(i.started_at, d.day)
          )))
        ) FILTER (WHERE i.started_at IS NOT NULL), 0)::bigint AS downtime_seconds
      FROM days d
      LEFT JOIN inc i
        ON i.ended_at > d.day AND i.started_at < LEAST(d.day + interval '1 day', now())
      GROUP BY d.day
      ORDER BY d.day ASC
      `,
      [monitorId]
    );
  }

  /**
   * Current state of the monitor and when it started, so the page can show
   * "Up for 4d 3h" / "Down for 12m". Down since = the active incident's start;
   * Up since = the last resolved incident's resolution (or monitor creation).
   */
  async getCurrentStatus(
    monitor: MonitorOrm
  ): Promise<{ status: 'up' | 'down'; since: Date }> {
    if (monitor.activeIncidentId) {
      const active = await this.incidentRepo.findOne({
        where: { id: monitor.activeIncidentId },
      });
      return { status: 'down', since: active?.startedAt ?? monitor.lastCheckAt ?? monitor.createdAt };
    }

    const lastResolved = await this.incidentRepo.findOne({
      where: { monitorId: monitor.id, status: IncidentStatus.RESOLVED },
      order: { resolvedAt: 'DESC' },
    });

    return {
      status: 'up',
      since: lastResolved?.resolvedAt ?? monitor.createdAt,
    };
  }
}
