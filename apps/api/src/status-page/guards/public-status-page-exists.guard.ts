import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { StatusPageDomainStatus } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';
import { isCustomDomainServed } from '../helpers/is-custom-domain-served';
import { formatDomain } from '../helpers/normalize-domain';
import { StatusPageService } from '../services/status-page.service';

/**
 * Resolves the status page a public request is for, from either the `:slug`
 * route parameter or a verified custom domain in the Host header.
 *
 * Unpublished pages are treated as non-existent: an operator drafting a page
 * must not leak it, and a wrong slug and an unpublished slug should be
 * indistinguishable from outside.
 */
@Injectable()
export class PublicStatusPageExistsGuard implements CanActivate {
  constructor(private readonly statusPageService: StatusPageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const statusPage = await this.resolve(request);

    if (!statusPage || !statusPage.isPublished) {
      throw new NotFoundException('Status page not found');
    }

    request.statusPage = statusPage;
    return true;
  }

  private async resolve(request: RequestContext) {
    const slug = request.params?.['slug'];

    if (slug && typeof slug === 'string') {
      return this.statusPageService.findBySlug(slug);
    }

    // Self-hosted without a custom-domain license: answer as for an unknown domain.
    // The slug route above keeps working.
    if (!isCustomDomainServed()) return null;

    const host = this.readHost(request);
    if (!host) return null;

    const page = await this.statusPageService.findByCustomDomain(host);

    // A domain only serves a page once we have proven it points at us —
    // otherwise anyone could claim someone else's hostname.
    if (!page || page.domainStatus !== StatusPageDomainStatus.ACTIVE) return null;

    return page;
  }

  private readHost(request: RequestContext): string | null {
    const forwarded = request.headers['x-forwarded-host'];
    const raw = Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? request.headers.host);

    return raw ? formatDomain(raw) : null;
  }
}
