import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RequestContext } from 'src/core/types/request-context.types';
import { isValidDomain } from '../helpers/normalize-domain';

@Injectable()
export class StatusPageValidDomainGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const domain = request.query['domain'] as string | undefined;

    if (!domain || !isValidDomain(domain)) {
      throw new BadRequestException('domain query parameter is required');
    }

    return true;
  }
}
