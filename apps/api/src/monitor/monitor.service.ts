import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  buildDailySourceSql,
  CheckOrm,
  MonitorOrm,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '@statter/database';
import { Repository } from 'typeorm';
import { uptimeWindowParams } from '../core/lib/check-history-window';

type ListMonitorsParams = {
  page: number;
  perPage: number;
  tagId?: string;
  search?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'lastCheckAt';
  sortOrder?: 'ASC' | 'DESC';
  status?: MonitorStatus;
  type?: MonitorType;
  region?: MonitorRegion;
};

@Injectable()
export class MonitorService {
  constructor(
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>,
    @InjectRepository(CheckOrm)
    private readonly checkRepo: Repository<CheckOrm>
  ) {}

  async findManyByWorkspaceId(workspaceId: string, params: ListMonitorsParams) {
    const page = params.page;
    const perPage = params.perPage;
    const skip = (page - 1) * perPage;

    const sortFieldByKey: Record<
      NonNullable<ListMonitorsParams['sortBy']>,
      'monitor.createdAt' | 'monitor.updatedAt' | 'monitor.name' | 'monitor.lastCheckAt'
    > = {
      createdAt: 'monitor.createdAt',
      updatedAt: 'monitor.updatedAt',
      name: 'monitor.name',
      lastCheckAt: 'monitor.lastCheckAt',
    };

    const sortBy = params.sortBy ?? 'createdAt';
    const sortOrder = params.sortOrder ?? 'DESC';

    const query = this.monitorRepo
      .createQueryBuilder('monitor')
      // Only the public profile of the creator — never the whole user row.
      .leftJoin('monitor.createdBy', 'createdBy')
      .addSelect([
        'createdBy.id',
        'createdBy.email',
        'createdBy.firstName',
        'createdBy.lastName',
        'createdBy.avatarUrl',
      ])
      .where('monitor.workspaceId = :workspaceId', { workspaceId });

    if (params.tagId) {
      query.andWhere(
        'monitor.id IN (SELECT mt.monitor_id FROM monitor_tags mt WHERE mt.tag_id = :tagId)',
        { tagId: params.tagId }
      );
    }

    if (params.search) {
      query.andWhere('(monitor.name ILIKE :search OR monitor.description ILIKE :search)', {
        search: `%${params.search}%`,
      });
    }

    if (params.status) {
      query.andWhere('monitor.status = :status', { status: params.status });
    }

    if (params.type) {
      query.andWhere('monitor.type = :type', { type: params.type });
    }

    if (params.region) {
      // Matches a monitor watched from that region, among others.
      query.andWhere(':region = ANY(monitor.regions::text[])', { region: params.region });
    }

    const [data, total] = await query
      .orderBy(sortFieldByKey[sortBy], sortOrder)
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

  async findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return await this.monitorRepo.findOne({
      where: {
        id,
        workspaceId,
      },
    });
  }

  async findById(id: string) {
    return await this.monitorRepo.findOne({ where: { id } });
  }

  async countByWorkspaceId(workspaceId: string) {
    return await this.monitorRepo.count({ where: { workspaceId } });
  }

  async createMonitor(params: Partial<MonitorOrm>) {
    return await this.monitorRepo.save(params);
  }

  async validateParentRelationship(
    workspaceId: string,
    monitorId: string | null,
    parentId: string | null
  ) {
    if (!parentId) return;

    if (monitorId && parentId === monitorId) {
      throw new BadRequestException('A monitor cannot be its own parent.');
    }

    const parent = await this.monitorRepo.findOne({
      where: { id: parentId, workspaceId },
      select: ['id', 'parentId'],
    });

    if (!parent) {
      throw new BadRequestException('Parent monitor was not found in this workspace.');
    }

    const visited = new Set<string>();
    let currentParentId: string | null = parentId;

    while (currentParentId) {
      if (visited.has(currentParentId)) {
        throw new BadRequestException('Monitor parent relationships cannot form a cycle.');
      }
      visited.add(currentParentId);

      if (monitorId && currentParentId === monitorId) {
        throw new BadRequestException('Monitor parent relationships cannot form a cycle.');
      }

      const parentRecord = await this.monitorRepo.findOne({
        where: { id: currentParentId },
        select: ['id', 'parentId'],
      });

      if (!parentRecord) {
        throw new BadRequestException('Parent monitor was not found in this workspace.');
      }

      currentParentId = parentRecord.parentId ?? null;
    }
  }

  async hasActiveIncidentInParentChain(monitorId: string): Promise<boolean> {
    let currentParentId: string | null = monitorId;
    const visited = new Set<string>();

    while (currentParentId) {
      if (visited.has(currentParentId)) break;
      visited.add(currentParentId);

      const monitor = await this.monitorRepo.findOne({
        where: { id: currentParentId },
        select: ['id', 'parentId', 'activeIncidentId'],
      });

      if (!monitor) break;

      if (monitor.parentId) {
        const parentMonitor = await this.monitorRepo.findOne({
          where: { id: monitor.parentId },
          select: ['id', 'activeIncidentId'],
        });

        if (parentMonitor?.activeIncidentId) {
          return true;
        }
      }

      currentParentId = monitor.parentId ?? null;
    }

    return false;
  }

  async updateMonitorById(id: string, params: Partial<MonitorOrm>) {
    await this.monitorRepo.update(id, params);
    return await this.monitorRepo.findOne({ where: { id } });
  }

  async deleteMonitorById(id: string) {
    await this.monitorRepo.delete(id);
  }

  async findLatestCheckByMonitorId(monitorId: string) {
    return await this.checkRepo.findOne({
      where: { monitorId },
      order: { checkedAt: 'DESC' },
    });
  }

  async findLatestChecksByMonitorIds(monitorIds: string[]) {
    if (monitorIds.length === 0) {
      return new Map<string, CheckOrm | null>();
    }

    // Single query: DISTINCT ON per monitor ordered by checkedAt DESC
    const rows = await this.checkRepo.query<Array<{ id: string; monitor_id: string }>>(
      `
      SELECT DISTINCT ON (monitor_id) id, monitor_id
      FROM checks
      WHERE monitor_id = ANY($1::uuid[])
      ORDER BY monitor_id, checked_at DESC
      `,
      [monitorIds]
    );

    const idToMonitorId = new Map(rows.map((r) => [r.id, r.monitor_id]));
    if (idToMonitorId.size === 0) {
      return new Map(monitorIds.map((id) => [id, null]));
    }

    const checks = await this.checkRepo.findBy(
      Array.from(idToMonitorId.keys()).map((id) => ({ id }))
    );

    const result = new Map<string, CheckOrm | null>(monitorIds.map((id) => [id, null]));
    for (const check of checks) {
      result.set(check.monitorId, check);
    }
    return result;
  }

  async getUptime30dBatch(monitorIds: string[]): Promise<Map<string, number>> {
    if (monitorIds.length === 0) return new Map();

    const rows = await this.checkRepo.query<Array<{ monitor_id: string; uptime_pct: string }>>(
      `
      WITH ${buildDailySourceSql({
        scope: 'src.monitor_id = ANY($1::uuid[])',
        from: '$2',
        to: '$3',
        source: 'hybrid',
      })}
      SELECT
        monitor_id,
        ROUND(COALESCE(
          (SUM(observed_seconds) - SUM(down_seconds) - SUM(degraded_seconds))
            / NULLIF(SUM(observed_seconds), 0) * 100,
          100
        ), 2) AS uptime_pct
      FROM daily
      GROUP BY monitor_id
      `,
      [monitorIds, ...uptimeWindowParams()]
    );

    return new Map(rows.map((r) => [r.monitor_id, Number(r.uptime_pct)]));
  }
}
