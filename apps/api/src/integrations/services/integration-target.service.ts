import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IntegrationTargetOrm } from '@statter/database';
import { EntityManager, In, Repository } from 'typeorm';

@Injectable()
export class IntegrationTargetService {
  constructor(
    @InjectRepository(IntegrationTargetOrm)
    private readonly repo: Repository<IntegrationTargetOrm>
  ) {}

  findAllByConnectionIdAndWorkspaceId(connectionId: string, workspaceId: string) {
    return this.repo.find({
      where: { connectionId, workspaceId },
      order: { createdAt: 'ASC' },
    });
  }

  findAllByWorkspaceId(workspaceId: string) {
    return this.repo.find({
      where: { workspaceId },
      relations: { connection: true },
      order: { createdAt: 'ASC' },
    });
  }

  findByIdAndConnectionIdAndWorkspaceId(id: string, connectionId: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, connectionId, workspaceId } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({
      where: { id, workspaceId },
      relations: { connection: true },
    });
  }

  async findByIdsAndWorkspaceId(
    ids: string[],
    workspaceId: string
  ): Promise<IntegrationTargetOrm[]> {
    if (ids.length === 0) return [];
    return this.repo.find({
      where: { id: In(ids), workspaceId },
      relations: { connection: true },
    });
  }

  create(params: Partial<IntegrationTargetOrm>, manager?: EntityManager) {
    const repo = manager ? manager.getRepository(IntegrationTargetOrm) : this.repo;
    return repo.save(params);
  }

  async updateById(id: string, params: Partial<IntegrationTargetOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  async deleteById(id: string, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(IntegrationTargetOrm) : this.repo;
    await repo.delete(id);
  }

  transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.repo.manager.transaction(work);
  }
}
