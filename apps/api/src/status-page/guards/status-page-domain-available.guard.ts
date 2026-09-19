import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';
import { formatDomain } from '../helpers/normalize-domain';
import { StatusPageService } from '../services/status-page.service';

/** Rejects a custom domain that is already attached to another status page. */
@Injectable()
export class StatusPageDomainAvailableGuard implements CanActivate {
  constructor(private readonly statusPageService: StatusPageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;

    const rawDomain = request.body?.customDomain;
    if (!rawDomain || typeof rawDomain !== 'string') return true;

    const domain = formatDomain(rawDomain);
    const taken = await this.statusPageService.isDomainTaken(domain, request.statusPage?.id);

    if (taken) {
      throw new ConflictException('That domain is already in use by another status page');
    }

    return true;
  }
}
