// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  IntegrationProvider,
} from '@statter/database';
import { EntityManager, In, LessThan, Not, Repository } from 'typeorm';

const WITH_SECRETS = { credentials: true, webhookSecret: true } as const;

@Injectable()
export class IntegrationConnectionService {
  constructor(
    @InjectRepository(IntegrationConnectionOrm)
    private readonly repo: Repository<IntegrationConnectionOrm>
  ) {}

  findAllByWorkspaceId(workspaceId: string) {
    return this.repo.find({ where: { workspaceId }, order: { createdAt: 'ASC' } });
  }

  async findWorkspaceIdsWithConnections(): Promise<string[]> {
    const rows = await this.repo
      .createQueryBuilder('connection')
      .select('DISTINCT connection.workspaceId', 'workspaceId')
      .getRawMany<{ workspaceId: string }>();
    return rows.map((row) => row.workspaceId);
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  countByWorkspaceId(workspaceId: string) {
    return this.repo.count({
      where: { workspaceId, status: Not(IntegrationConnectionStatus.PENDING_SETUP) },
    });
  }

  countPendingByWorkspaceId(workspaceId: string) {
    return this.repo.count({
      where: { workspaceId, status: IntegrationConnectionStatus.PENDING_SETUP },
    });
  }

  findWithSecretsByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({
      where: { id, workspaceId },
      select: this.selectWithSecrets(),
    });
  }

  findWithSecretsByIdAndProvider(id: string, provider: IntegrationProvider) {
    return this.repo.findOne({
      where: { id, provider },
      select: this.selectWithSecrets(),
    });
  }

  createPending(
    params: Partial<IntegrationConnectionOrm> & { workspaceId: string },
    maxPending: number
  ): Promise<IntegrationConnectionOrm | null> {
    return this.repo.manager.transaction(async (manager) => {
      await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
        `integration-connections:${params.workspaceId}`,
      ]);

      const repo = manager.getRepository(IntegrationConnectionOrm);
      const pending = await repo.count({
        where: {
          workspaceId: params.workspaceId,
          status: IntegrationConnectionStatus.PENDING_SETUP,
        },
      });
      if (pending >= maxPending) return null;

      return repo.save(repo.create(params));
    });
  }

  activateWithinLimit(
    id: string,
    workspaceId: string,
    changes: Partial<IntegrationConnectionOrm>,
    maxConnections: number
  ): Promise<IntegrationConnectionOrm | null> {
    return this.repo.manager.transaction(async (manager) => {
      await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
        `integration-connections:${workspaceId}`,
      ]);

      const repo = manager.getRepository(IntegrationConnectionOrm);
      const count = await repo.count({
        where: { workspaceId, status: Not(IntegrationConnectionStatus.PENDING_SETUP) },
      });
      if (count >= maxConnections) return null;

      await repo.update(
        { id, workspaceId, status: IntegrationConnectionStatus.PENDING_SETUP },
        { ...changes, status: IntegrationConnectionStatus.ACTIVE }
      );
      return repo.findOneOrFail({ where: { id, workspaceId } });
    });
  }

  async deletePendingCreatedBefore(createdBefore: Date): Promise<number> {
    const result = await this.repo.delete({
      status: IntegrationConnectionStatus.PENDING_SETUP,
      createdAt: LessThan(createdBefore),
    });
    return result.affected ?? 0;
  }

  transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.repo.manager.transaction(work);
  }

  async updateById(id: string, params: Partial<IntegrationConnectionOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  async updateIfStatusIn(
    id: string,
    statuses: IntegrationConnectionStatus[],
    params: Partial<IntegrationConnectionOrm>
  ): Promise<IntegrationConnectionOrm | null> {
    const result = await this.repo.update({ id, status: In(statuses) }, params);
    if (!result.affected) return null;
    return this.repo.findOneOrFail({ where: { id } });
  }

  async restoreFromNeedsReauth(
    id: string,
    nextStatus: IntegrationConnectionStatus = IntegrationConnectionStatus.ACTIVE
  ): Promise<void> {
    await this.repo.update(
      { id, status: IntegrationConnectionStatus.NEEDS_REAUTH },
      { status: nextStatus, lastError: null, lastErrorAt: null }
    );
  }

  async markNeedsReauth(id: string, lastError: string): Promise<void> {
    await this.repo.update(
      { id, status: IntegrationConnectionStatus.ACTIVE },
      { status: IntegrationConnectionStatus.NEEDS_REAUTH, lastError, lastErrorAt: new Date() }
    );
  }

  async recordError(id: string, lastError: string): Promise<void> {
    await this.repo.update(id, { lastError, lastErrorAt: new Date() });
  }

  async deleteById(id: string, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(IntegrationConnectionOrm) : this.repo;
    await repo.delete(id);
  }

  private selectWithSecrets() {
    const columns = Object.fromEntries(
      this.repo.metadata.columns.map((column) => [column.propertyName, true])
    ) as Record<keyof IntegrationConnectionOrm, true>;
    return { ...columns, ...WITH_SECRETS };
  }
}
