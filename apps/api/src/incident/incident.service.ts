import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CheckStatus, IncidentOrm, IncidentStatus, MonitorOrm } from '@statter/database';
import { Repository } from 'typeorm';

type ListIncidentsParams = {
  page: number;
  perPage: number;
  monitorId?: string;
  projectId?: string;
  status?: 'open' | 'resolved';
  search?: string;
  sortOrder?: 'ASC' | 'DESC';
};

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

  async findByWorkspaceId(workspaceId: string, params: ListIncidentsParams) {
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
}
