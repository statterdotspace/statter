// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  buildClaimIntegrationDeliveriesSql,
  buildReviveIntegrationDeliverySql,
  IntegrationDeliveryVariant,
  IntegrationDeliveryOrm,
  IntegrationDeliveryStatus,
} from '@statter/database';
import { In, Repository } from 'typeorm';

const STATUS_FILTERS: Record<'succeeded' | 'pending' | 'dead', IntegrationDeliveryStatus[]> = {
  succeeded: [IntegrationDeliveryStatus.SUCCEEDED],
  pending: [IntegrationDeliveryStatus.PENDING, IntegrationDeliveryStatus.IN_FLIGHT],
  dead: [IntegrationDeliveryStatus.DEAD],
};

export type EnqueueDeliveryParams = Pick<
  IntegrationDeliveryOrm,
  'workspaceId' | 'connectionId' | 'targetId' | 'incidentId' | 'variant' | 'dedupeKey' | 'payload'
>;

@Injectable()
export class IntegrationDeliveryService {
  constructor(
    @InjectRepository(IntegrationDeliveryOrm)
    private readonly repo: Repository<IntegrationDeliveryOrm>
  ) {}

  async enqueue(rows: EnqueueDeliveryParams[]): Promise<void> {
    if (rows.length === 0) return;

    await this.repo
      .createQueryBuilder()
      .insert()
      .into(IntegrationDeliveryOrm)
      .values(rows)
      .orIgnore()
      .execute();
  }

  async enqueueOrRevive(row: EnqueueDeliveryParams): Promise<void> {
    const { sql, params } = buildReviveIntegrationDeliverySql(row);
    await this.repo.query(sql, params);
  }

  async claimDue(
    limit: number,
    lockSeconds: number,
    perConnection: number
  ): Promise<IntegrationDeliveryOrm[]> {
    const { sql, params } = buildClaimIntegrationDeliveriesSql(limit, lockSeconds, perConnection);
    const result: unknown = await this.repo.query(sql, params);

    const rows = (Array.isArray(result) && Array.isArray(result[0]) ? result[0] : result) as {
      id: string;
    }[];
    const ids = rows.map((row) => row.id);
    if (ids.length === 0) return [];

    return this.repo.find({ where: { id: In(ids) }, order: { createdAt: 'ASC' } });
  }

  findByDedupeKey(dedupeKey: string, workspaceId: string) {
    return this.repo.findOne({ where: { dedupeKey, workspaceId } });
  }

  async findTargetIdsWithPendingCreate(incidentId: string, workspaceId: string): Promise<string[]> {
    const rows = await this.repo.find({
      where: {
        incidentId,
        workspaceId,
        variant: IntegrationDeliveryVariant.CREATE_ISSUE,
        status: In([IntegrationDeliveryStatus.PENDING, IntegrationDeliveryStatus.IN_FLIGHT]),
      },
      select: { targetId: true },
    });
    return rows.map((row) => row.targetId).filter((id): id is string => Boolean(id));
  }

  async updateById(id: string, params: Partial<IntegrationDeliveryOrm>): Promise<void> {
    await this.repo.update(id, params);
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  /**
   * Puts a dead delivery back in the queue as if it were new, so the runner
   * claims it on its next tick. `lastError` stays until the next outcome —
   * the runner reads it to look the issue up by marker before filing again.
   * Returns false when it is no longer dead (someone else retried it).
   */
  async requeueDeadByIdAndWorkspaceId(id: string, workspaceId: string): Promise<boolean> {
    const result = await this.repo.update(
      { id, workspaceId, status: IntegrationDeliveryStatus.DEAD },
      {
        status: IntegrationDeliveryStatus.PENDING,
        attempts: 0,
        nextAttemptAt: new Date(),
        lockedUntil: null,
        completedAt: null,
      }
    );
    return (result.affected ?? 0) > 0;
  }

  /** When each connection of the workspace last delivered something, in one query. */
  async findLastDeliveredAtByWorkspaceId(
    workspaceId: string,
    connectionIds: string[]
  ): Promise<Map<string, Date>> {
    if (connectionIds.length === 0) return new Map();

    const rows = await this.repo
      .createQueryBuilder('delivery')
      .select('delivery.connectionId', 'connectionId')
      .addSelect('MAX(delivery.completedAt)', 'lastDeliveredAt')
      .where('delivery.workspaceId = :workspaceId', { workspaceId })
      .andWhere('delivery.connectionId IN (:...connectionIds)', { connectionIds })
      .andWhere('delivery.status = :status', { status: IntegrationDeliveryStatus.SUCCEEDED })
      .groupBy('delivery.connectionId')
      .getRawMany<{ connectionId: string; lastDeliveredAt: Date | string | null }>();

    return new Map(
      rows
        .filter((row) => row.lastDeliveredAt)
        .map((row) => [row.connectionId, new Date(row.lastDeliveredAt!)])
    );
  }

  async listByWorkspaceId(
    workspaceId: string,
    page: number,
    perPage: number,
    status?: 'succeeded' | 'pending' | 'dead',
    connectionId?: string
  ) {
    const statuses = status ? STATUS_FILTERS[status] : null;
    const [data, total] = await this.repo.findAndCount({
      where: {
        workspaceId,
        ...(connectionId ? { connectionId } : {}),
        ...(statuses ? { status: In(statuses) } : {}),
      },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * perPage,
      take: perPage,
    });

    return {
      data,
      meta: { page, perPage, total, totalPages: Math.max(1, Math.ceil(total / perPage)) },
    };
  }
}
