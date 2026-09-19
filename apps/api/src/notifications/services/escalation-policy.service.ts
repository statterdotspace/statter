import { Injectable } from '@nestjs/common';
import { EscalationPolicyOrm } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

@Injectable()
export class EscalationPolicyService {
  constructor(
    @InjectRepository(EscalationPolicyOrm)
    private readonly repo: Repository<EscalationPolicyOrm>
  ) {}

  findAllByWorkspaceId(workspaceId: string): Promise<EscalationPolicyOrm[]> {
    return this.repo.find({ where: { workspaceId }, order: { createdAt: 'ASC' } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findDefaultByWorkspaceId(workspaceId: string) {
    return this.repo.findOne({ where: { workspaceId, isDefault: true } });
  }

  create(params: Partial<EscalationPolicyOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<EscalationPolicyOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  /** Only one policy per workspace may be the fallback. */
  clearDefaultExcept(workspaceId: string, keepId: string) {
    return this.repo.update({ workspaceId, id: Not(keepId) }, { isDefault: false });
  }

  deleteById(id: string) {
    return this.repo.delete(id);
  }
}
