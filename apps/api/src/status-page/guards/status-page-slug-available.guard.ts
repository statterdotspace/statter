import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { slugify } from '@statter/utils';
import { RequestContext } from '../../core/types/request-context.types';
import { StatusPageService } from '../services/status-page.service';

/**
 * Rejects a slug that another page already owns. Slugs are global because they
 * address the page on the shared host, so uniqueness is checked across
 * workspaces (including soft-deleted pages, whose URLs stay reserved).
 */
@Injectable()
export class StatusPageSlugAvailableGuard implements CanActivate {
  constructor(private readonly statusPageService: StatusPageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const rawSlug = request.body?.slug;
    if (!rawSlug || typeof rawSlug !== 'string') return true;

    const slug = slugify(rawSlug);
    const taken = await this.statusPageService.isSlugTaken(slug, request.statusPage?.id);

    if (taken) {
      throw new ConflictException('That status page address is already taken');
    }

    return true;
  }
}
