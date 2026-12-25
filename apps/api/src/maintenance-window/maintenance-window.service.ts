import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MaintenanceWindowOrm } from '@statter/database';
import { isMaintenanceWindowActiveAt } from '@statter/utils';
import { Equal, IsNull, LessThanOrEqual, MoreThanOrEqual, Or, Repository } from 'typeorm';
import {
  MaintenanceWindowSortField,
  MaintenanceWindowsFilter,
} from './dto/request/list-maintenance-windows-query.dto';

interface ListParams {
  page: number;
  perPage: number;
  monitorId?: string;
  filter?: MaintenanceWindowsFilter;
  startsFrom?: string;
  startsTo?: string;
  sortBy?: MaintenanceWindowSortField;
  sortOrder?: 'ASC' | 'DESC';
}

@Injectable()
export class MaintenanceWindowService {
  constructor(
    @InjectRepository(MaintenanceWindowOrm)
    private readonly repo: Repository<MaintenanceWindowOrm>
  ) {}

  create(params: Partial<MaintenanceWindowOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<MaintenanceWindowOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOne({ where: { id } });
  }

  async deleteById(id: string) {
    await this.repo.delete(id);
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  /**
   * Returns any active window (workspace-wide OR monitor-scoped) that covers `at`.
   * Used by check-result listeners to suppress incident creation / notifications.
   *
   * The DB narrows candidates to windows whose validity bounds contain `at`
   * (anchor ≤ at ≤ until|∞); recurrence rules (weekday / day-of-month / interval
   * / time-of-day) are then evaluated in JS, timezone-aware.
   */
  async findActiveForMonitor(
    workspaceId: string,
    monitorId: string,
    at: Date
  ): Promise<MaintenanceWindowOrm | null> {
    const candidates = await this.repo.find({
      where: {
        workspaceId,
        monitorId: Or(IsNull(), Equal(monitorId)),
        startsAt: LessThanOrEqual(at),
        endsAt: Or(IsNull(), MoreThanOrEqual(at)),
      },
      order: { startsAt: 'DESC' },
    });

    return candidates.find((window) => isMaintenanceWindowActiveAt(window, at)) ?? null;
  }

  /**
   * Windows a status page should announce: workspace-wide ones, plus any scoped
   * to a monitor the page lists. Only windows the operator marked as public are
   * returned, and past one-off windows are dropped — a status page shows what
   * is happening now and what is coming.
   */
  findPublishedForStatusPage(
    workspaceId: string,
    monitorIds: string[],
    since: Date
  ): Promise<MaintenanceWindowOrm[]> {
    const query = this.repo
      .createQueryBuilder('mw')
      .where('mw.workspaceId = :workspaceId', { workspaceId })
      .andWhere('mw.publishToStatusPages = true')
      // Recurring windows have no fixed end, so they always stay relevant.
      .andWhere("(mw.endsAt IS NULL OR mw.endsAt >= :since OR mw.recurrence <> 'once')", {
        since,
      });

    if (monitorIds.length) {
      query.andWhere('(mw.monitorId IS NULL OR mw.monitorId IN (:...monitorIds))', {
        monitorIds,
      });
    } else {
      query.andWhere('mw.monitorId IS NULL');
    }

    return query.orderBy('mw.startsAt', 'ASC').take(50).getMany();
  }

  async findManyByWorkspaceId(workspaceId: string, params: ListParams) {
    const now = new Date();
    const query = this.repo
      .createQueryBuilder('mw')
      // Only what a list row shows — the creator's public profile and the
      // scoped monitor's identity, never the whole rows.
      .leftJoin('mw.createdBy', 'createdBy')
      .addSelect([
        'createdBy.id',
        'createdBy.email',
        'createdBy.firstName',
        'createdBy.lastName',
        'createdBy.avatarUrl',
      ])
      .leftJoin('mw.monitor', 'monitor', 'monitor.workspaceId = mw.workspaceId')
      .addSelect(['monitor.id', 'monitor.name', 'monitor.type'])
      .where('mw.workspaceId = :workspaceId', { workspaceId });

    if (params.monitorId) {
      query.andWhere('(mw.monitorId = :monitorId OR mw.monitorId IS NULL)', {
        monitorId: params.monitorId,
      });
    }

    switch (params.filter) {
      case MaintenanceWindowsFilter.ACTIVE:
        query.andWhere('mw.startsAt <= :now', { now }).andWhere('mw.endsAt >= :now', { now });
        query.orderBy('mw.startsAt', 'DESC');
        break;
      case MaintenanceWindowsFilter.UPCOMING:
        query.andWhere('mw.startsAt > :now', { now });
        query.orderBy('mw.startsAt', 'ASC');
        break;
      case MaintenanceWindowsFilter.PAST:
        query.andWhere('mw.endsAt < :now', { now });
        query.orderBy('mw.endsAt', 'DESC');
        break;
      default:
        query.orderBy('mw.startsAt', 'DESC');
    }

    if (params.startsFrom) {
      query.andWhere('mw.startsAt >= :startsFrom', { startsFrom: params.startsFrom });
    }
    if (params.startsTo) {
      query.andWhere('mw.startsAt <= :startsTo', { startsTo: params.startsTo });
    }

    // An explicit sort overrides the per-status default ordering above.
    if (params.sortBy) {
      query.orderBy(`mw.${params.sortBy}`, params.sortOrder ?? 'DESC');
    }

    const skip = (params.page - 1) * params.perPage;
    const [data, total] = await query.skip(skip).take(params.perPage).getManyAndCount();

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
}
