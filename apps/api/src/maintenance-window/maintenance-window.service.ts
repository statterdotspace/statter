import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MaintenanceWindowOrm } from '@statter/database';
import { isMaintenanceWindowActiveAt } from '@statter/utils';
import { Equal, IsNull, LessThanOrEqual, MoreThanOrEqual, Or, Repository } from 'typeorm';
import { MaintenanceWindowsFilter } from './dto/request/list-maintenance-windows-query.dto';

interface ListParams {
  page: number;
  perPage: number;
  monitorId?: string;
  filter?: MaintenanceWindowsFilter;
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

  async findManyByWorkspaceId(workspaceId: string, params: ListParams) {
    const now = new Date();
    const query = this.repo
      .createQueryBuilder('mw')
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
