import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiKeyOrm } from '@statter/database';
import { IsNull, Repository } from 'typeorm';

@Injectable()
export class ApiKeyService {
  constructor(
    @InjectRepository(ApiKeyOrm)
    private readonly apiKeyRepo: Repository<ApiKeyOrm>
  ) {}

  findManyByWorkspaceId(workspaceId: string) {
    return this.apiKeyRepo.find({
      where: { workspaceId },
      order: { revokedAt: { direction: 'ASC', nulls: 'FIRST' }, createdAt: 'DESC' },
    });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.apiKeyRepo.findOne({ where: { id, workspaceId } });
  }

  /**
   * Resolves a presented token by its hash, loading the workspace with the
   * relations entitlement checks need (same shape WorkspaceService.findById
   * returns, so downstream plan helpers behave identically).
   */
  findByTokenHash(tokenHash: string) {
    return this.apiKeyRepo.findOne({
      where: { tokenHash },
      relations: { workspace: { subscription: true, limits: true } },
    });
  }

  /** Keys that currently work — used for the plan's allowance. */
  countActiveByWorkspaceId(workspaceId: string) {
    return this.apiKeyRepo.count({ where: { workspaceId, revokedAt: IsNull() } });
  }

  create(params: Partial<ApiKeyOrm>) {
    return this.apiKeyRepo.save(params);
  }

  async updateById(id: string, params: Partial<ApiKeyOrm>) {
    await this.apiKeyRepo.update(id, params);
    return this.apiKeyRepo.findOne({ where: { id } });
  }

  async touchLastUsedAt(id: string, usedAt: Date) {
    await this.apiKeyRepo.update(id, { lastUsedAt: usedAt });
  }

  async deleteById(id: string) {
    await this.apiKeyRepo.delete(id);
  }
}
