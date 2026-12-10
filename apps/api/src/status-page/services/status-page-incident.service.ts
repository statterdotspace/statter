import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  StatusPageIncidentOrm,
  StatusPageIncidentImpact,
  StatusPageIncidentStatus,
  StatusPageIncidentUpdateOrm,
} from '@statter/database';
import { escapeLikePattern } from '@statter/utils';
import { ILike, MoreThanOrEqual, Not, Repository } from 'typeorm';

interface ListParams {
  page: number;
  perPage: number;
  status?: StatusPageIncidentStatus | 'open';
  impact?: StatusPageIncidentImpact;
  search?: string;
  sortBy?: 'startedAt' | 'updatedAt' | 'title';
  sortOrder?: 'ASC' | 'DESC';
  sourceIncidentId?: string;
}

@Injectable()
export class StatusPageIncidentService {
  constructor(
    @InjectRepository(StatusPageIncidentOrm)
    private readonly incidentRepo: Repository<StatusPageIncidentOrm>,
    @InjectRepository(StatusPageIncidentUpdateOrm)
    private readonly updateRepo: Repository<StatusPageIncidentUpdateOrm>
  ) {}

  create(params: Partial<StatusPageIncidentOrm>) {
    return this.incidentRepo.save(params);
  }

  async updateById(id: string, params: Partial<StatusPageIncidentOrm>) {
    await this.incidentRepo.update(id, params);
    return this.findById(id);
  }

  /** Replaces the affected-component set; `save` handles the join table. */
  async setComponents(incident: StatusPageIncidentOrm, components: StatusPageIncidentOrm['components']) {
    incident.components = components;
    await this.incidentRepo.save(incident);
    return this.findById(incident.id);
  }

  async deleteById(id: string) {
    await this.incidentRepo.delete(id);
  }

  findById(id: string) {
    return this.incidentRepo.findOne({
      where: { id },
      relations: ['components', 'updates'],
      order: { updates: { createdAt: 'DESC' } },
    });
  }

  findByIdAndPageId(id: string, statusPageId: string) {
    return this.incidentRepo.findOne({
      where: { id, statusPageId },
      relations: ['components', 'updates'],
      order: { updates: { createdAt: 'DESC' } },
    });
  }

  /** Incidents still being worked on — these drive the public page banner. */
  findUnresolvedByPageId(statusPageId: string) {
    return this.incidentRepo.find({
      where: { statusPageId, status: Not(StatusPageIncidentStatus.RESOLVED) },
      relations: ['components', 'updates'],
      order: { startedAt: 'DESC' },
    });
  }

  /** Incident history for the public timeline, limited to the page's window. */
  findByPageIdSince(statusPageId: string, since: Date) {
    return this.incidentRepo.find({
      where: { statusPageId, startedAt: MoreThanOrEqual(since) },
      relations: ['components', 'updates'],
      order: { startedAt: 'DESC' },
    });
  }

  async findManyByPageId(statusPageId: string, params: ListParams) {
    const skip = (params.page - 1) * params.perPage;

    const [data, total] = await this.incidentRepo.findAndCount({
      where: {
        statusPageId,
        ...(params.status ? { status: params.status === 'open' ? Not(StatusPageIncidentStatus.RESOLVED) : params.status } : {}),
        ...(params.impact ? { impact: params.impact } : {}),
        ...(params.sourceIncidentId ? { sourceIncidentId: params.sourceIncidentId } : {}),
        ...(params.search?.trim() ? { title: ILike(`%${escapeLikePattern(params.search.trim())}%`) } : {}),
      },
      relations: ['components', 'updates'],
      order: { [params.sortBy ?? 'startedAt']: params.sortOrder ?? 'DESC', id: 'ASC' },
      skip,
      take: params.perPage,
    });

    return {
      data,
      meta: {
        page: params.page,
        perPage: params.perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.perPage)),
      },
    };
  }

  // --- updates --------------------------------------------------------------

  createUpdate(params: Partial<StatusPageIncidentUpdateOrm>) {
    return this.updateRepo.save(params);
  }

  findUpdatesByIncidentId(incidentId: string) {
    return this.updateRepo.find({
      where: { incidentId },
      order: { createdAt: 'DESC' },
    });
  }

  async deleteUpdateById(id: string) {
    await this.updateRepo.delete(id);
  }

  findUpdateByIdAndIncidentId(id: string, incidentId: string) {
    return this.updateRepo.findOne({ where: { id, incidentId } });
  }
}
