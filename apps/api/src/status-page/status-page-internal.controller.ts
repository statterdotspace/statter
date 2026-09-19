import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../notifications/guards/internal-api-key.guard';
import { StatusPageDomainService } from './services/status-page-domain.service';
import { StatusPageValidDomainGuard } from './guards/status-page-valid-domain';

/**
 * Endpoints for our own infrastructure, not for customers.
 *
 * The edge proxy calls `/allowed-domain` before requesting a certificate for an
 * incoming hostname (Caddy's on-demand TLS `ask` hook). Answering here means a
 * certificate is only ever issued for a domain a paying workspace has verified,
 * which is what stops the proxy being used to mint certificates for arbitrary
 * hostnames.
 */
@Controller('internal/status-pages')
@UseGuards(InternalApiKeyGuard)
export class StatusPageInternalController {
  constructor(private readonly domainService: StatusPageDomainService) {}

  @UseGuards(StatusPageValidDomainGuard)
  @Get('allowed-domain')
  async isAllowedDomain(@Query('domain') domain: string) {
    const allowed = await this.domainService.isDomainAllowed(domain);

    // Caddy treats any non-2xx as "do not issue", so the status code carries
    // the answer as well as the body.
    if (!allowed) {
      throw new BadRequestException('Domain is not configured for a published status page');
    }

    return { allowed: true };
  }
}
