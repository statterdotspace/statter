import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  CheckStatus,
  IncidentOrm,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
  MonitorOrm,
} from '@statter/database';
import { Repository } from 'typeorm';
import {
  ListIncidentsParams,
  MonitorDailyUptimeRaw,
  MonitorPeriodStatRaw,
  MonitorsDailyUptimeRaw,
  OpenIncidentDetails,
} from './types';

@Injectable()
export class IncidentService {
  constructor(
    @InjectRepository(IncidentOrm)
    private readonly incidentRepo: Repository<IncidentOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  async hasActiveIncidentInParentChain(monitorId: string): Promise<boolean> {
    let parentId: string | null = monitorId;
    const visited = new Set<string>();

    while (parentId) {
      if (visited.has(parentId)) break;
      visited.add(parentId);

      const monitor = await this.monitorRepo.findOne({
        where: { id: parentId },
        select: ['id', 'parentId', 'activeIncidentId'],
      });

      if (!monitor) break;

      if (monitor.parentId) {
        const parent = await this.monitorRepo.findOne({
          where: { id: monitor.parentId },
          select: ['id', 'activeIncidentId'],
        });

        if (parent?.activeIncidentId) {
          return true;
        }
      }

      parentId = monitor.parentId ?? null;
    }

    return false;
  }

  async openIncident(
    monitor: MonitorOrm,
    cause: CheckStatus,
    startedAt: Date,
    details: OpenIncidentDetails = {}
  ): Promise<IncidentOrm> {
    const incident = await this.incidentRepo.save({
      monitorId: monitor.id,
      workspaceId: monitor.workspaceId,
      status: IncidentStatus.OPEN,
      cause: cause as CheckStatus,
      startedAt,
      trigger: details.trigger ?? IncidentTrigger.AVAILABILITY,
      severity: details.severity ?? IncidentSeverity.SEV2,
      summary: details.summary ?? null,
      escalationPolicyId: details.escalationPolicyId ?? null,
      escalationTier: 0,
      escalationNextAt: details.escalationNextAt ?? null,
      affectedRegions: details.affectedRegions ?? [],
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
      // Nothing left to page about — take it out of the escalation chain.
      escalationNextAt: null,
    });

    await this.monitorRepo.update(monitorId, {
      activeIncidentId: null,
    });
  }

  /**
   * An acknowledgement is what stops the ladder: `escalationNextAt` is cleared
   * in the same write, so no later tier can fire.
   */
  async acknowledge(incidentId: string, userId: string): Promise<void> {
    await this.incidentRepo.update(incidentId, {
      acknowledgedAt: new Date(),
      acknowledgedById: userId,
      escalationNextAt: null,
    });
  }

  async assign(incidentId: string, assigneeId: string | null): Promise<void> {
    await this.incidentRepo.update(incidentId, { assigneeId });
  }

  async updateSeverity(incidentId: string, severity: IncidentSeverity): Promise<void> {
    await this.incidentRepo.update(incidentId, { severity });
  }

  async updateEscalationState(
    incidentId: string,
    tier: number,
    nextAt: Date | null
  ): Promise<void> {
    await this.incidentRepo.update(incidentId, {
      escalationTier: tier,
      escalationNextAt: nextAt,
    });
  }

  /**
   * Open, unacknowledged incidents whose next escalation tier is due. The
   * runner polls this once a minute — an acknowledgement or a resolution has
   * already nulled `escalationNextAt`, so neither can be picked up here.
   */
  async findDueForEscalation(now: Date, limit: number): Promise<IncidentOrm[]> {
    return this.incidentRepo
      .createQueryBuilder('incident')
      .innerJoinAndSelect('incident.monitor', 'monitor')
      .where('incident.status = :status', { status: IncidentStatus.OPEN })
      .andWhere('incident.acknowledgedAt IS NULL')
      .andWhere('incident.escalationNextAt IS NOT NULL')
      .andWhere('incident.escalationNextAt <= :now', { now })
      .orderBy('incident.escalationNextAt', 'ASC')
      .limit(limit)
      .getMany();
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.incidentRepo.findOne({
      where: { id, workspaceId },
      relations: ['monitor'],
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

    if (params.tagId) {
      query.andWhere(
        'monitor.id IN (SELECT mt.monitor_id FROM monitor_tags mt WHERE mt.tag_id = :tagId)',
        { tagId: params.tagId }
      );
    }

    if (params.status) {
      query.andWhere('incident.status = :status', { status: params.status });
    }

    if (params.severity) {
      query.andWhere('incident.severity = :severity', { severity: params.severity });
    }

    if (params.acknowledged !== undefined) {
      query.andWhere(
        params.acknowledged
          ? 'incident.acknowledgedAt IS NOT NULL'
          : 'incident.acknowledgedAt IS NULL'
      );
    }

    if (params.assigneeId) {
      query.andWhere('incident.assigneeId = :assigneeId', { assigneeId: params.assigneeId });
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
   * Counts consecutive checks that broke the latency budget. Reset on the
   * first check that comes back inside it, so a single slow response never
   * accumulates into an incident.
   */
  async updateLatencyBreachCounter(monitorId: string, isBreaching: boolean): Promise<number> {
    await this.monitorRepo
      .createQueryBuilder()
      .update()
      .set({
        consecutiveLatencyBreaches: isBreaching ? () => 'consecutive_latency_breaches + 1' : 0,
      })
      .where('id = :id', { id: monitorId })
      .execute();

    const monitor = await this.monitorRepo.findOneOrFail({ where: { id: monitorId } });
    return monitor.consecutiveLatencyBreaches;
  }

  /**
   * The window a monitor was actually being watched in, used by every uptime
   * figure on the page. Without it an incident that never got resolved (because
   * results simply stopped arriving) would be counted as downtime for every day
   * since, painting the whole bar red for a monitor nobody was checking.
   *
   * A heartbeat has no checks of its own — the overdue runner is its observer —
   * so it stays observed while it is active. Everything else is observed until
   * a few intervals after its last result, so a late check does not punch a
   * hole in the day.
   */
  private static readonly OBSERVED_BOUNDS_CTE = `
      bounds AS (
        SELECT
          m.created_at AS observed_from,
          (m.type = 'heartbeat') AS is_heartbeat,
          CASE
            WHEN m.type = 'heartbeat' AND m.status = 'active' THEN now()
            ELSE LEAST(
              now(),
              COALESCE(m.last_check_at, m.created_at)
                + make_interval(secs => GREATEST(COALESCE(m.interval_seconds, 60) * 3, 300))
            )
          END AS observed_to
        FROM monitors m
        WHERE m.id = $1
      )`;

  /**
   * Incidents with an end we can actually defend. A resolved one ends when it
   * was resolved; an open one ends at the newest failing result — never later
   * than the observed window — so an incident nobody ever closed (because the
   * checks simply stopped) does not keep accruing downtime forever. A heartbeat
   * writes no failing checks, so its open incidents run to the observed end.
   */
  private static readonly OBSERVED_INCIDENTS_CTE = `
      inc AS (
        SELECT
          i.started_at,
          CASE
            WHEN i.resolved_at IS NOT NULL THEN i.resolved_at
            WHEN b.is_heartbeat THEN b.observed_to
            ELSE LEAST(b.observed_to, COALESCE((
              SELECT MAX(c.checked_at)
              FROM checks c
              WHERE c.monitor_id = i.monitor_id
                AND c.checked_at >= i.started_at
                AND c.status <> 'up'
            ), i.started_at))
          END AS ended_at
        FROM incidents i
        CROSS JOIN bounds b
        WHERE i.monitor_id = $1
      )`;

  /**
   * Per-period uptime/downtime report for a single monitor, derived from
   * incidents — the single source of truth for downtime across the whole page.
   * Downtime/longest/avg use each incident's duration clamped to the period
   * window (open incidents run up to now), so downtime = avg × count.
   */
  async getMonitorPeriodStats(monitorId: string): Promise<MonitorPeriodStatRaw[]> {
    return this.incidentRepo.query<MonitorPeriodStatRaw[]>(
      `
      WITH ${IncidentService.OBSERVED_BOUNDS_CTE},
      periods(label, ord, start_at) AS (
        VALUES
          ('Last 24 hours',  1, now() - interval '24 hours'),
          ('Last 7 days',    2, now() - interval '7 days'),
          ('Last 30 days',   3, now() - interval '30 days'),
          ('Last 90 days',   4, now() - interval '90 days'),
          ('Last 12 months', 5, now() - interval '12 months')
      ),
${IncidentService.OBSERVED_INCIDENTS_CTE}
      SELECT
        p.label,
        p.ord,
        -- Uptime is a share of the time we were watching, not of wall clock.
        GREATEST(0, EXTRACT(EPOCH FROM (
          LEAST(now(), b.observed_to) - GREATEST(p.start_at, b.observed_from)
        )))::bigint AS window_seconds,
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
      CROSS JOIN bounds b
      LEFT JOIN inc i ON i.ended_at > GREATEST(p.start_at, b.observed_from)
      GROUP BY p.label, p.ord, p.start_at, b.observed_from, b.observed_to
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
      WITH ${IncidentService.OBSERVED_BOUNDS_CTE},
      days AS (
        SELECT generate_series(
          date_trunc('day', now()) - interval '29 days',
          date_trunc('day', now()),
          interval '1 day'
        ) AS day
      ),
      day_checks AS (
        SELECT date_trunc('day', checked_at) AS day, COUNT(*) AS checks
        FROM checks
        WHERE monitor_id = $1
          AND checked_at >= date_trunc('day', now()) - interval '29 days'
        GROUP BY 1
      ),
${IncidentService.OBSERVED_INCIDENTS_CTE},
      per_day AS (
        SELECT
          d.day,
          GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(d.day + interval '1 day', b.observed_to) - GREATEST(d.day, b.observed_from)
          )))::bigint AS day_seconds,
          COALESCE(SUM(
            GREATEST(0, EXTRACT(EPOCH FROM (
              LEAST(i.ended_at, d.day + interval '1 day', b.observed_to)
                - GREATEST(i.started_at, d.day, b.observed_from)
            )))
          ) FILTER (WHERE i.started_at IS NOT NULL), 0)::bigint AS downtime_seconds,
          COALESCE(MAX(dc.checks), 0)::bigint AS checks,
          b.is_heartbeat
        FROM days d
        CROSS JOIN bounds b
        LEFT JOIN day_checks dc ON dc.day = d.day
        LEFT JOIN inc i
          ON i.ended_at > d.day
         AND i.started_at < LEAST(d.day + interval '1 day', b.observed_to)
        GROUP BY d.day, b.observed_from, b.observed_to, b.is_heartbeat
      )
      SELECT
        day,
        -- A failing check is still a check, so a day with no checks at all is a
        -- day nobody was watching: it reports as "no data" (grey) instead of
        -- carrying an unresolved incident across weeks of silence as downtime.
        -- A heartbeat has no checks of its own and is judged by its runner, so
        -- it keeps whatever its incidents say.
        CASE WHEN checks = 0 AND NOT is_heartbeat THEN 0 ELSE day_seconds END AS day_seconds,
        CASE WHEN checks = 0 AND NOT is_heartbeat THEN 0 ELSE downtime_seconds END
          AS downtime_seconds
      FROM per_day
      ORDER BY day ASC
      `,
      [monitorId]
    );
  }

  /**
   * Daily incident-derived downtime for several monitors at once, over an
   * arbitrary window. Status pages render a bar per component, so asking per
   * monitor would mean one query per row; this keeps it to a single round trip
   * while using the same incident source of truth as the rest of the app.
   */
  async getDailyUptimeForMonitors(
    monitorIds: string[],
    days: number
  ): Promise<MonitorsDailyUptimeRaw[]> {
    if (!monitorIds.length) return [];

    return this.incidentRepo.query<MonitorsDailyUptimeRaw[]>(
      `
      WITH monitors AS (
        SELECT unnest($1::uuid[]) AS monitor_id
      ),
      days AS (
        SELECT generate_series(
          date_trunc('day', now()) - make_interval(days => $2::int - 1),
          date_trunc('day', now()),
          interval '1 day'
        ) AS day
      ),
      grid AS (
        SELECT m.monitor_id, d.day FROM monitors m CROSS JOIN days d
      ),
      inc AS (
        SELECT monitor_id, started_at, COALESCE(resolved_at, now()) AS ended_at
        FROM incidents
        WHERE monitor_id = ANY($1::uuid[])
      )
      SELECT
        g.monitor_id,
        g.day,
        EXTRACT(EPOCH FROM (LEAST(g.day + interval '1 day', now()) - g.day))::bigint AS day_seconds,
        COALESCE(SUM(
          GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(i.ended_at, g.day + interval '1 day', now()) - GREATEST(i.started_at, g.day)
          )))
        ) FILTER (WHERE i.started_at IS NOT NULL), 0)::bigint AS downtime_seconds
      FROM grid g
      LEFT JOIN inc i
        ON i.monitor_id = g.monitor_id
       AND i.ended_at > g.day
       AND i.started_at < LEAST(g.day + interval '1 day', now())
      GROUP BY g.monitor_id, g.day
      ORDER BY g.monitor_id, g.day ASC
      `,
      [monitorIds, days]
    );
  }

  /**
   * Current state of the monitor and when it started, so the page can show
   * "Up for 4d 3h" / "Down for 12m". Down since = the active incident's start;
   * Up since = the last resolved incident's resolution (or monitor creation).
   */
  async getCurrentStatus(monitor: MonitorOrm): Promise<{ status: 'up' | 'down'; since: Date }> {
    if (monitor.activeIncidentId) {
      const active = await this.incidentRepo.findOne({
        where: { id: monitor.activeIncidentId },
      });
      return {
        status: 'down',
        since: active?.startedAt ?? monitor.lastCheckAt ?? monitor.createdAt,
      };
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
