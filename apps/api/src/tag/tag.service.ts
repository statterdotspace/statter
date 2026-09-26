import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorTagOrm, TagOrm } from '@statter/database';
import { In, Repository } from 'typeorm';

@Injectable()
export class TagService {
  constructor(
    @InjectRepository(TagOrm)
    private readonly tagRepo: Repository<TagOrm>,
    @InjectRepository(MonitorTagOrm)
    private readonly monitorTagRepo: Repository<MonitorTagOrm>
  ) {}

  findManyByWorkspaceId(workspaceId: string) {
    return this.tagRepo.find({ where: { workspaceId }, order: { name: 'ASC' } });
  }

  /** Number of monitors linked to each tag, keyed by tag id (missing tags → 0). */
  async countMonitorsByTagIds(tagIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>(tagIds.map((id) => [id, 0]));
    if (tagIds.length === 0) return counts;

    const rows = await this.monitorTagRepo
      .createQueryBuilder('monitorTag')
      .select('monitorTag.tagId', 'tagId')
      .addSelect('COUNT(*)', 'count')
      .where('monitorTag.tagId IN (:...tagIds)', { tagIds })
      .groupBy('monitorTag.tagId')
      .getRawMany<{ tagId: string; count: string }>();

    for (const row of rows) counts.set(row.tagId, Number(row.count));
    return counts;
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.tagRepo.findOne({ where: { id, workspaceId } });
  }

  findByWorkspaceAndName(workspaceId: string, name: string) {
    return this.tagRepo.findOne({ where: { workspaceId, name } });
  }

  create(params: Partial<TagOrm>) {
    return this.tagRepo.save(params);
  }

  async updateById(id: string, params: Partial<TagOrm>) {
    await this.tagRepo.update(id, params);
    return this.tagRepo.findOne({ where: { id } });
  }

  async deleteById(id: string) {
    await this.tagRepo.delete(id);
  }

  /**
   * Find-or-create tags by name within a workspace, returning the resolved
   * rows. Names are trimmed and de-duplicated; empty names are dropped.
   */
  async upsertManyByName(workspaceId: string, names: string[]): Promise<TagOrm[]> {
    const clean = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
    if (clean.length === 0) return [];

    await this.tagRepo
      .createQueryBuilder()
      .insert()
      .into(TagOrm)
      .values(clean.map((name) => ({ workspaceId, name })))
      .orIgnore()
      .execute();

    return this.tagRepo.find({ where: { workspaceId, name: In(clean) } });
  }

  /** Replace a monitor's tag links with exactly `tagIds`. */
  async setMonitorTags(monitorId: string, tagIds: string[]): Promise<void> {
    await this.monitorTagRepo.delete({ monitorId });
    const unique = [...new Set(tagIds)];
    if (unique.length === 0) return;

    await this.monitorTagRepo
      .createQueryBuilder()
      .insert()
      .into(MonitorTagOrm)
      .values(unique.map((tagId) => ({ monitorId, tagId })))
      .orIgnore()
      .execute();
  }

  /** Tag names attached to a single monitor. */
  async findNamesByMonitorId(monitorId: string): Promise<string[]> {
    const links = await this.monitorTagRepo.find({
      where: { monitorId },
      relations: ['tag'],
    });
    return links.map((link) => link.tag.name);
  }

  /** Tags grouped by monitor id, for building list/detail responses in one query. */
  async findTagsByMonitorIds(monitorIds: string[]): Promise<Map<string, TagOrm[]>> {
    const map = new Map<string, TagOrm[]>(monitorIds.map((id) => [id, []]));
    if (monitorIds.length === 0) return map;

    const links = await this.monitorTagRepo.find({
      where: { monitorId: In(monitorIds) },
      relations: ['tag'],
    });

    for (const link of links) {
      const list = map.get(link.monitorId) ?? [];
      list.push(link.tag);
      map.set(link.monitorId, list);
    }
    return map;
  }
}
