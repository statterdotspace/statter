import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StatusPageVisibility } from '@statter/database';
import { verifyPassword } from '../../auth/helpers/password.helpers';
import { RequestContext } from '../../core/types/request-context.types';
import { isIpAllowed } from '../helpers/match-ip';

/**
 * Enforces a page's visibility setting for public requests.
 *
 * Password-protected pages accept the password either as a header (the SPA
 * sends it after the visitor unlocks the page) or as a cookie, so a reload does
 * not prompt again.
 */
@Injectable()
export class StatusPageAccessGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();
    const statusPage = request.statusPage;

    // Not our responsibility — PublicStatusPageExistsGuard resolves the page.
    if (!statusPage) return true;

    if (statusPage.visibility === StatusPageVisibility.PUBLIC) return true;

    if (statusPage.visibility === StatusPageVisibility.IP_RESTRICTED) {
      if (isIpAllowed(request.ip, statusPage.ipAllowlist)) return true;
      throw new ForbiddenException('This status page is restricted to approved networks');
    }

    if (statusPage.visibility === StatusPageVisibility.PASSWORD) {
      if (!statusPage.passwordHash) return true;

      const supplied = this.readPassword(request);
      if (supplied && (await verifyPassword(supplied, statusPage.passwordHash))) {
        return true;
      }

      throw new UnauthorizedException('This status page is password protected');
    }

    return true;
  }

  private readPassword(request: RequestContext): string | null {
    const header = request.headers['x-status-page-password'];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    if (fromHeader) return fromHeader;

    const cookieName = `status_page_${request.statusPage?.id}`;
    return request.cookies?.[cookieName] ?? null;
  }
}
