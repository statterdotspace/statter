import { Injectable } from '@nestjs/common';
import { NotificationRuleOrm } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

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

  create(params: Partial<NotificationRuleOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<NotificationRuleOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  deleteById(id: string) {
    return this.repo.delete(id);
  }
}
