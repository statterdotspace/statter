import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { isSelfHosted } from '@statter/utils';
import { getSelfHostedTier } from '../billing/helpers/get-effective-plan';
import { getStatusPageCapabilities } from '../billing/helpers/get-status-page-capabilities';
import { InternalApiKeyGuard } from '../notifications/guards/internal-api-key.guard';
import { StatusPageDomainService } from './services/status-page-domain.service';
import { StatusPageValidDomainGuard } from './guards/status-page-valid-domain';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SWAGGER_AUTH } from '../core/swagger/swagger.constants';

/**
 * Endpoints for our own infrastructure, not for customers.
 *
 * The edge proxy calls `/allowed-domain` before requesting a certificate for an
 * incoming hostname (Caddy's on-demand TLS `ask` hook). Answering here means a
 * certificate is only ever issued for a domain a paying workspace has verified,
 * which is what stops the proxy being used to mint certificates for arbitrary
 * hostnames.
 */
@ApiTags(SWAGGER_TAGS.INTERNAL)
@ApiSecurity(SWAGGER_AUTH.INTERNAL_API_KEY)
@SkipThrottle()
@Controller('internal/status-pages')
@UseGuards(InternalApiKeyGuard)
export class StatusPageInternalController {
  constructor(private readonly domainService: StatusPageDomainService) {}

  @UseGuards(StatusPageValidDomainGuard)
  @Get('allowed-domain')
  @ApiQuery({ name: 'domain', description: 'Hostname the edge proxy wants to issue a certificate for.' })
  @ApiOperation({
    summary: 'Check domain is allowed (internal)',
    description: 'Caddy on-demand TLS hook: 2xx only for a domain a workspace has verified on a published page.',
  })
  @ApiOkResponse({ schema: { type: 'object', properties: { allowed: { type: 'boolean' } } } })
  async isAllowedDomain(@Query('domain') domain: string) {
    // Self-hosted: without a license that includes custom domains (lost, expired or
    // revoked), answer as for an unknown domain so no certificate is issued.
    const entitled = !isSelfHosted() || getStatusPageCapabilities(getSelfHostedTier()).customDomain;
    const allowed = entitled && (await this.domainService.isDomainAllowed(domain));

    // Caddy treats any non-2xx as "do not issue", so the status code carries
    // the answer as well as the body.
    if (!allowed) {
      throw new BadRequestException('Domain is not configured for a published status page');
    }

    return { allowed: true };
  }
}
