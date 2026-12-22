// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  IncidentExternalIssueOrigin,
  IncidentExternalIssueOrm,
  IncidentStatus,
  IntegrationConnectionStatus,
  IntegrationProvider,
} from '@statter/database';
import { MoreThanOrEqual, Repository } from 'typeorm';

@Injectable()
export class IncidentExternalIssueService {
  constructor(
    @InjectRepository(IncidentExternalIssueOrm)
    private readonly repo: Repository<IncidentExternalIssueOrm>
  ) {}

  findAllByIncidentIdAndWorkspaceId(incidentId: string, workspaceId: string) {
    return this.repo.find({
      where: { incidentId, workspaceId },
      relations: { target: true },
      order: { createdAt: 'ASC' },
    });
  }

  findByIdAndIncidentIdAndWorkspaceId(id: string, incidentId: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, incidentId, workspaceId } });
  }

  findByIncidentIdAndTargetId(incidentId: string, targetId: string, workspaceId: string) {
    return this.repo.findOne({ where: { incidentId, targetId, workspaceId } });
  }

  async findLinkedTargetIds(incidentId: string, workspaceId: string): Promise<string[]> {
    const rows = await this.repo.find({
      where: { incidentId, workspaceId },
      select: { targetId: true },
    });
    return rows.map((row) => row.targetId).filter((id): id is string => Boolean(id));
  }

  findOpenByMonitorIdAndTargetId(monitorId: string, targetId: string, workspaceId: string) {
    return this.repo
      .createQueryBuilder('link')
      .innerJoin('link.incident', 'incident')
      .where('link.workspaceId = :workspaceId', { workspaceId })
      .andWhere('link.targetId = :targetId', { targetId })
      .andWhere('incident.monitorId = :monitorId', { monitorId })
      .andWhere(`link.externalState = 'open'`)
      .orderBy('link.createdAt', 'DESC')
      .getOne();
  }

  findAllByConnectionIdAndExternalId(
    connectionId: string,
    provider: IntegrationProvider,
    externalId: string,
    workspaceId: string
  ) {
    return this.repo.find({
      where: { connectionId, provider, externalId, workspaceId },
      order: { createdAt: 'DESC' },
    });
  }

  countAutoCreatedSince(targetId: string, workspaceId: string, since: Date) {
    return this.repo.count({
      where: {
        targetId,
        workspaceId,
        origin: IncidentExternalIssueOrigin.AUTO,
        createdAt: MoreThanOrEqual(since),
      },
    });
  }

  findDueForReconcile(syncedBefore: Date, limit: number) {
    return this.repo
      .createQueryBuilder('link')
      .innerJoin('link.incident', 'incident')
      .innerJoin('link.connection', 'connection')
      .where('incident.status = :open', { open: IncidentStatus.OPEN })
      .andWhere('connection.status = :active', { active: IntegrationConnectionStatus.ACTIVE })
      .andWhere('(link.lastSyncedAt IS NULL OR link.lastSyncedAt < :syncedBefore)', {
        syncedBefore,
      })
      .orderBy('link.lastSyncedAt', 'ASC', 'NULLS FIRST')
      .limit(limit)
      .getMany();
  }

  create(params: Partial<IncidentExternalIssueOrm>) {
    return this.repo.save(this.repo.create(params));
  }

  async updateById(id: string, params: Partial<IncidentExternalIssueOrm>): Promise<void> {
    await this.repo.update(id, params);
  }

  async deleteById(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
