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

  async listByWorkspaceId(
    workspaceId: string,
    page: number,
    perPage: number,
    status?: 'succeeded' | 'pending' | 'dead'
  ) {
    const statuses = status ? STATUS_FILTERS[status] : null;
    const [data, total] = await this.repo.findAndCount({
      where: { workspaceId, ...(statuses ? { status: In(statuses) } : {}) },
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
