// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuditLogOrm } from '@statter/database';
import { escapeLikePattern } from '@statter/utils';
import { Repository } from 'typeorm';
import type { AuditLogSortField } from './dto/request/list-audit-logs-query.dto';

export interface AuditLogFilters {
  action?: string;
  userId?: string;
  search?: string;
  from?: Date;
  to?: Date;
}

export interface AuditLogSort {
  sortBy: AuditLogSortField;
  sortOrder: 'ASC' | 'DESC';
}

export interface ListAuditLogsResult {
  data: AuditLogOrm[];
  total: number;
}

const applyFilters = (
  qb: ReturnType<Repository<AuditLogOrm>['createQueryBuilder']>,
  workspaceId: string,
  filters: AuditLogFilters
) => {
  qb.where('log.workspaceId = :workspaceId', { workspaceId });

  if (filters.action) qb.andWhere('log.action = :action', { action: filters.action });
  if (filters.userId) qb.andWhere('log.userId = :userId', { userId: filters.userId });
  if (filters.search) {
    const term = `%${escapeLikePattern(filters.search)}%`;
    qb.andWhere(
      '(log.action ILIKE :search OR log.userEmail ILIKE :search OR log.targetLabel ILIKE :search)',
      { search: term }
    );
  }
  if (filters.from) qb.andWhere('log.createdAt >= :from', { from: filters.from });
  if (filters.to) qb.andWhere('log.createdAt <= :to', { to: filters.to });

  return qb;
};

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLogOrm)
    private readonly auditLogRepo: Repository<AuditLogOrm>
  ) {}

  create(params: Partial<AuditLogOrm>) {
    return this.auditLogRepo.save(params);
  }

  async findManyByWorkspaceId(
    workspaceId: string,
    filters: AuditLogFilters,
    page: number,
    perPage: number,
    sort: AuditLogSort = { sortBy: 'createdAt', sortOrder: 'DESC' }
  ): Promise<ListAuditLogsResult> {
    const qb = applyFilters(
      this.auditLogRepo.createQueryBuilder('log'),
      workspaceId,
      filters
    );

    qb.orderBy(`log.${sort.sortBy}`, sort.sortOrder, 'NULLS LAST');
    if (sort.sortBy !== 'createdAt') qb.addOrderBy('log.createdAt', 'DESC');

    const [data, total] = await qb
      .addOrderBy('log.id', 'DESC')
      .skip((page - 1) * perPage)
      .take(perPage)
      .getManyAndCount();

    return { data, total };
  }

  findManyForExport(
    workspaceId: string,
    filters: AuditLogFilters,
    limit: number
  ): Promise<AuditLogOrm[]> {
    const qb = applyFilters(
      this.auditLogRepo.createQueryBuilder('log'),
      workspaceId,
      filters
    );

    return qb.orderBy('log.createdAt', 'DESC').addOrderBy('log.id', 'DESC').take(limit).getMany();
  }
}
