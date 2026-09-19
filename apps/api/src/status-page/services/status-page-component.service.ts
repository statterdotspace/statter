import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { StatusPageComponentOrm, StatusPageGroupOrm } from '@statter/database';
import { In, Repository } from 'typeorm';
import { ComponentPlacement, GroupPlacement } from '../types';

@Injectable()
export class StatusPageComponentService {
  constructor(
    @InjectRepository(StatusPageComponentOrm)
    private readonly componentRepo: Repository<StatusPageComponentOrm>,
    @InjectRepository(StatusPageGroupOrm)
    private readonly groupRepo: Repository<StatusPageGroupOrm>
  ) {}

  // --- components -----------------------------------------------------------

  createComponent(params: Partial<StatusPageComponentOrm>) {
    return this.componentRepo.save(params);
  }

  async updateComponentById(id: string, params: Partial<StatusPageComponentOrm>) {
    await this.componentRepo.update(id, params);
    return this.findComponentById(id);
  }

  async deleteComponentById(id: string) {
    await this.componentRepo.delete(id);
  }

  findComponentById(id: string) {
    return this.componentRepo.findOne({ where: { id } });
  }

  findComponentByIdAndPageId(id: string, statusPageId: string) {
    return this.componentRepo.findOne({ where: { id, statusPageId } });
  }

  findComponentsByPageId(statusPageId: string) {
    return this.componentRepo.find({
      where: { statusPageId },
      relations: ['monitor'],
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  findComponentsByIds(ids: string[], statusPageId: string): Promise<StatusPageComponentOrm[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.componentRepo.find({ where: { id: In(ids), statusPageId } });
  }

  countComponentsByPageId(statusPageId: string) {
    return this.componentRepo.count({ where: { statusPageId } });
  }

  async nextComponentPosition(statusPageId: string, groupId: string | null): Promise<number> {
    const { max } = await this.componentRepo
      .createQueryBuilder('component')
      .select('MAX(component.position)', 'max')
      .where('component.statusPageId = :statusPageId', { statusPageId })
      .andWhere(groupId ? 'component.groupId = :groupId' : 'component.groupId IS NULL', {
        groupId,
      })
      .getRawOne<{ max: number | null }>() ?? { max: null };

    return (max ?? -1) + 1;
  }

  /**
   * Applies a whole drag-and-drop result in one transaction so the list never
   * renders with duplicate or missing positions mid-write.
   */
  async applyComponentPlacements(
    statusPageId: string,
    placements: ComponentPlacement[]
  ): Promise<void> {
    if (!placements.length) return;

    await this.componentRepo.manager.transaction(async (manager) => {
      await Promise.all(
        placements.map((placement) =>
          manager.update(
            StatusPageComponentOrm,
            { id: placement.id, statusPageId },
            { groupId: placement.groupId, position: placement.position }
          )
        )
      );
    });
  }

  // --- groups ---------------------------------------------------------------

  createGroup(params: Partial<StatusPageGroupOrm>) {
    return this.groupRepo.save(params);
  }

  async updateGroupById(id: string, params: Partial<StatusPageGroupOrm>) {
    await this.groupRepo.update(id, params);
    return this.findGroupById(id);
  }

  /**
   * Removing a group must not remove its components — the FK is `SET NULL`, so
   * they fall back to the page's top level.
   */
  async deleteGroupById(id: string) {
    await this.groupRepo.delete(id);
  }

  findGroupById(id: string) {
    return this.groupRepo.findOne({ where: { id } });
  }

  findGroupByIdAndPageId(id: string, statusPageId: string) {
    return this.groupRepo.findOne({ where: { id, statusPageId } });
  }

  findGroupsByPageId(statusPageId: string) {
    return this.groupRepo.find({
      where: { statusPageId },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  async nextGroupPosition(statusPageId: string): Promise<number> {
    const { max } = await this.groupRepo
      .createQueryBuilder('group')
      .select('MAX(group.position)', 'max')
      .where('group.statusPageId = :statusPageId', { statusPageId })
      .getRawOne<{ max: number | null }>() ?? { max: null };

    return (max ?? -1) + 1;
  }

  async applyGroupPlacements(statusPageId: string, placements: GroupPlacement[]): Promise<void> {
    if (!placements.length) return;

    await this.groupRepo.manager.transaction(async (manager) => {
      await Promise.all(
        placements.map((placement) =>
          manager.update(
            StatusPageGroupOrm,
            { id: placement.id, statusPageId },
            { position: placement.position }
          )
        )
      );
    });
  }
}
