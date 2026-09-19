import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from '../../core/types/request-context.types';

/** Ensures the resolved status page has a custom domain to act on. */
@Injectable()
export class StatusPageHasCustomDomainGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.statusPage) return true;

    if (!request.statusPage.customDomain) {
      throw new BadRequestException('No custom domain configured for this status page');
    }

    return true;
  }
}
