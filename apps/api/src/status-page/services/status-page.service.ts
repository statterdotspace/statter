import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { StatusPageOrm } from '@statter/database';
import { Not, Repository } from 'typeorm';

interface ListParams {
  page: number;
  perPage: number;
  search?: string;
}

@Injectable()
export class StatusPageService {
  constructor(
    @InjectRepository(StatusPageOrm)
    private readonly repo: Repository<StatusPageOrm>
  ) {}

  create(params: Partial<StatusPageOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<StatusPageOrm>) {
    await this.repo.update(id, params);
    return this.findById(id);
  }

  async deleteById(id: string) {
    await this.repo.softDelete(id);
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  findAllByWorkspaceId(workspaceId: string) {
    return this.repo.find({ where: { workspaceId }, order: { createdAt: 'ASC' } });
  }

  countByWorkspaceId(workspaceId: string) {
    return this.repo.count({ where: { workspaceId } });
  }

  /** Public lookup by the shared-host slug. Unpublished pages are included so
   *  the caller can decide between 404 and a preview. */
  findBySlug(slug: string) {
    return this.repo.findOne({ where: { slug } });
  }

  /** Public lookup by a verified custom domain (Host header resolution). */
  findByCustomDomain(customDomain: string) {
    return this.repo.findOne({ where: { customDomain } });
  }

  async isSlugTaken(slug: string, excludeId?: string): Promise<boolean> {
    const count = await this.repo.count({
      where: excludeId ? { slug, id: Not(excludeId) } : { slug },
      withDeleted: true,
    });
    return count > 0;
  }

  async isDomainTaken(customDomain: string, excludeId?: string): Promise<boolean> {
    const count = await this.repo.count({
      where: excludeId ? { customDomain, id: Not(excludeId) } : { customDomain },
    });
    return count > 0;
  }

  async findManyByWorkspaceId(workspaceId: string, params: ListParams) {
    const query = this.repo
      .createQueryBuilder('page')
      .where('page.workspaceId = :workspaceId', { workspaceId });

    if (params.search) {
      query.andWhere('(page.name ILIKE :search OR page.slug ILIKE :search)', {
        search: `%${params.search}%`,
      });
    }

    const skip = (params.page - 1) * params.perPage;
    const [data, total] = await query
      .orderBy('page.createdAt', 'DESC')
      .skip(skip)
      .take(params.perPage)
      .getManyAndCount();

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

  /** Pages whose custom domain still needs a DNS check, oldest check first. */
  findPendingDomainVerifications(limit: number) {
    return this.repo
      .createQueryBuilder('page')
      .where('page.customDomain IS NOT NULL')
      .andWhere('page.domainStatus IN (:...statuses)', {
        statuses: ['pending', 'verifying'],
      })
      .orderBy('page.domainLastCheckedAt', 'ASC', 'NULLS FIRST')
      .take(limit)
      .getMany();
  }
}
