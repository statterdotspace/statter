import { Injectable } from '@nestjs/common';
import { NotificationRuleOrm } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

@Injectable()
export class NotificationRuleService {
  constructor(
    @InjectRepository(NotificationRuleOrm)
    private readonly repo: Repository<NotificationRuleOrm>
  ) {}

  findAllByWorkspaceId(workspaceId: string): Promise<NotificationRuleOrm[]> {
    return this.repo.find({
      where: { workspaceId },
      order: { order: 'ASC', createdAt: 'ASC' },
    });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  create(params: Partial<NotificationRuleOrm>, manager?: EntityManager) {
    const repo = manager ? manager.getRepository(NotificationRuleOrm) : this.repo;
    return repo.save(params);
  }

  async updateById(id: string, params: Partial<NotificationRuleOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  deleteById(id: string) {
    return this.repo.delete(id);
  }

  async removeIntegrationTargetIds(
    workspaceId: string,
    targetIds: string[],
    manager?: EntityManager
  ): Promise<void> {
    if (targetIds.length === 0) return;

    const repo = manager ? manager.getRepository(NotificationRuleOrm) : this.repo;
    await repo
      .createQueryBuilder()
      .update(NotificationRuleOrm)
      .set({
        integrationTargetIds: () =>
          'ARRAY(SELECT kept.id FROM unnest(integration_target_ids) WITH ORDINALITY AS kept(id, position) WHERE kept.id <> ALL(CAST(:targetIds AS uuid[])) ORDER BY kept.position)',
        enabled: () =>
          'CASE WHEN cardinality(notification_ids) = 0 AND integration_target_ids <@ CAST(:targetIds AS uuid[]) THEN false ELSE enabled END',
      })
      .where('workspace_id = :workspaceId', { workspaceId })
      .andWhere('integration_target_ids && CAST(:targetIds AS uuid[])', { targetIds })
      .execute();
  }
}
