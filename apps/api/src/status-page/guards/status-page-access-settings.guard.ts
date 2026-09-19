import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { StatusPageVisibility } from '@statter/database';
import { RequestContext } from '../../core/types/request-context.types';

/**
 * Guards the interdependencies between a status page's access settings: a page
 * cannot switch to password protection without a password, nor to IP
 * restriction without an allowlist. Whether the requirement is met is judged
 * against the incoming body first, falling back to the page's existing state —
 * the same merge the controller applies when building the patch.
 */
@Injectable()
export class StatusPageAccessSettingsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestContext>();

    if (!request.user) return true;
    if (!request.statusPage) return true;

    const body = request.body as Record<string, unknown> | undefined;
    const visibility = body?.['visibility'];
    if (visibility === undefined) return true;

    if (visibility === StatusPageVisibility.PASSWORD) {
      const willHavePassword =
        body?.['password'] !== undefined
          ? Boolean(body['password'])
          : Boolean(request.statusPage.passwordHash);

      if (!willHavePassword) {
        throw new BadRequestException('Set a password before switching to password protection');
      }
    }

    if (visibility === StatusPageVisibility.IP_RESTRICTED) {
      const bodyAllowlist = body?.['ipAllowlist'];
      const willHaveAllowlist =
        bodyAllowlist !== undefined
          ? Array.isArray(bodyAllowlist) && bodyAllowlist.length > 0
          : Boolean(request.statusPage.ipAllowlist?.length);

      if (!willHaveAllowlist) {
        throw new BadRequestException('Add at least one IP range before restricting by IP');
      }
    }

    return true;
  }
}
