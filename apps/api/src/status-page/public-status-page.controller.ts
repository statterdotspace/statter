import {
  Body,
  Controller,
  Get,
  Header,
  NotFoundException,
  Post,
  Query,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { randomBytes } from 'crypto';
import {
  StatusPageDomainStatus,
  StatusPageOrm,
  StatusPageSubscriberChannel,
  StatusPageSubscriberStatus,
  StatusPageVisibility,
} from '@statter/database';
import { isSelfHosted } from '@statter/utils';
import { getSelfHostedTier } from '../billing/helpers/get-effective-plan';
import { getStatusPageCapabilities } from '../billing/helpers/get-status-page-capabilities';
import { isCustomDomainServed } from './helpers/is-custom-domain-served';
import { formatDomain } from './helpers/normalize-domain';
import { StatusPageService } from './services/status-page.service';
import { verifyPassword } from '../auth/helpers/password.helpers';
import { CurrentStatusPage } from './decorators/current-status-page.decorator';
import { RequiresStatusPageCapability } from './decorators/requires-status-page-capability.decorator';
import {
  StatusPageSubscriptionTokenDto,
  SubscribeToStatusPageDto,
} from './dto/request/subscriber.dto';
import { PublicStatusPageExistsGuard } from './guards/public-status-page-exists.guard';
import { PublicStatusPageCapabilityGuard } from './guards/public-status-page-capability.guard';
import { StatusPageAccessGuard } from './guards/status-page-access.guard';
import { StatusPageSubscriberChannelAllowedGuard } from './guards/status-page-subscriber-channel-allowed.guard';
import { StatusPageSubscriptionsEnabledGuard } from './guards/status-page-subscriptions-enabled.guard';
import { buildRssFeed } from './helpers/build-rss-feed';
import { buildStatusBadge } from './helpers/build-status-badge';
import { StatusPageNotifierService } from './services/status-page-notifier.service';
import { StatusPageSnapshotService } from './services/status-page-snapshot.service';
import { StatusPageSubscriberService } from './services/status-page-subscriber.service';
import { StatusPageValidDomainGuard } from './guards/status-page-valid-domain';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';

/**
 * Unauthenticated endpoints backing the public page. Everything here is
 * resolved by slug or by verified custom domain, and gated by the page's own
 * visibility settings rather than by workspace membership.
 */
@ApiTags(SWAGGER_TAGS.STATUS_PAGES)
@Controller('public/status-pages')
export class PublicStatusPageController {
  constructor(
    private readonly snapshotService: StatusPageSnapshotService,
    private readonly subscriberService: StatusPageSubscriberService,
    private readonly notifier: StatusPageNotifierService,
    private readonly statusPageService: StatusPageService
  ) {}

  /**
   * Maps a custom domain to its page slug so the frontend's middleware can
   * rewrite an incoming host to the right route. Declared before `:slug` so it
   * is not swallowed by that wildcard.
   *
   * Only verified domains on published pages resolve — the same rule the edge
   * proxy applies before issuing a certificate.
   */
  @UseGuards(StatusPageValidDomainGuard)
  @Get('resolve')
  @ApiOperation({ summary: 'Resolve a custom domain', description: 'Maps a verified custom domain to its status page slug. Only published pages with an active domain resolve.' })
  @ApiQuery({ name: 'domain', description: 'The custom domain (host) to resolve.' })
  @ApiOkResponse({ schema: { type: 'object', properties: { slug: { type: 'string' } } } })
  async resolveDomain(@Query('domain') domain: string) {
    const page = isCustomDomainServed()
      ? await this.statusPageService.findByCustomDomain(formatDomain(domain))
      : null;

    if (!page || !page.isPublished || page.domainStatus !== StatusPageDomainStatus.ACTIVE) {
      throw new NotFoundException('No status page is served from that domain');
    }

    return { slug: page.slug };
  }

  /**
   * Tells the page shell what variant of gate to render before any content is
   * requested, so a password prompt does not need a failed request first.
   */
  @Get(':slug/access')
  @UseGuards(PublicStatusPageExistsGuard)
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiOperation({ summary: 'Get page access gate', description: 'Returns what kind of gate (public/password) the page shell should render before loading content.' })
  @ApiOkResponse({ description: 'Minimal page metadata and its visibility.' })
  getAccess(@CurrentStatusPage() statusPage: StatusPageOrm) {
    // Self-hosted: branding follows the license tier on read, like the snapshot does.
    // Cloud is unchanged (the plan listener clears branding on downgrade).
    const capabilities = isSelfHosted() ? getStatusPageCapabilities(getSelfHostedTier()) : null;

    return {
      name: statusPage.name,
      visibility: statusPage.visibility,
      logoUrl: !capabilities || capabilities.customLogo ? statusPage.logoUrl : null,
      brandColor: !capabilities || capabilities.customColors ? statusPage.brandColor : null,
      defaultTheme: statusPage.defaultTheme,
    };
  }

  /** Exchanges a password for a cookie that unlocks subsequent requests. */
  @Post(':slug/unlock')
  @UseGuards(PublicStatusPageExistsGuard)
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiOperation({ summary: 'Unlock a password-protected page', description: 'Exchanges the page password for a cookie that unlocks subsequent requests.' })
  @ApiOkResponse({ schema: { type: 'object', properties: { unlocked: { type: 'boolean' } } } })
  async unlock(
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body('password') password: string,
    @Res({ passthrough: true }) response: Response
  ) {
    if (statusPage.visibility !== StatusPageVisibility.PASSWORD || !statusPage.passwordHash) {
      return { unlocked: true };
    }

    const isValid = await verifyPassword(password, statusPage.passwordHash);

    if (!password || !isValid) {
      throw new UnauthorizedException('Incorrect password');
    }

    response.cookie(`status_page_${statusPage.id}`, password, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env['NODE_ENV'] === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { unlocked: true };
  }

  @Get(':slug')
  @UseGuards(PublicStatusPageExistsGuard, StatusPageAccessGuard)
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiOperation({ summary: 'Get public status snapshot', description: 'The full public snapshot: components, current statuses, uptime and recent incidents.' })
  @ApiOkResponse({ description: 'Public status page snapshot.' })
  getSnapshot(@CurrentStatusPage() statusPage: StatusPageOrm) {
    return this.snapshotService.build(statusPage);
  }

  @Get(':slug/feed.rss')
  @UseGuards(PublicStatusPageExistsGuard, StatusPageAccessGuard, PublicStatusPageCapabilityGuard)
  @RequiresStatusPageCapability('rssFeed')
  @Header('Content-Type', 'application/rss+xml; charset=utf-8')
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiOperation({ summary: 'Incident RSS feed', description: 'RSS feed of incidents for the status page. Requires the rssFeed capability.' })
  @ApiProduces('application/rss+xml')
  @ApiOkResponse({ description: 'RSS 2.0 XML document.', schema: { type: 'string' } })
  async getFeed(@CurrentStatusPage() statusPage: StatusPageOrm) {
    const snapshot = await this.snapshotService.build(statusPage);
    return buildRssFeed(snapshot);
  }

  /**
   * TODO: DELETE This
   */
  @Get(':slug/badge.svg')
  @UseGuards(PublicStatusPageExistsGuard, PublicStatusPageCapabilityGuard)
  @RequiresStatusPageCapability('embeds')
  @Header('Content-Type', 'image/svg+xml; charset=utf-8')
  @Header('Cache-Control', 'max-age=60, s-maxage=60')
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiQuery({ name: 'label', required: false, description: 'Override the badge label (defaults to the page name).' })
  @ApiOperation({ summary: 'Status badge (SVG)', description: 'An embeddable SVG status badge. Requires the embeds capability.' })
  @ApiProduces('image/svg+xml')
  @ApiOkResponse({ description: 'SVG badge document.', schema: { type: 'string' } })
  async getBadge(@CurrentStatusPage() statusPage: StatusPageOrm, @Query('label') label?: string) {
    const snapshot = await this.snapshotService.build(statusPage);
    return buildStatusBadge((label || statusPage.name).slice(0, 40), snapshot.overallStatus);
  }

  // --- subscriptions --------------------------------------------------------

  @Post(':slug/subscribe')
  @UseGuards(
    PublicStatusPageExistsGuard,
    StatusPageAccessGuard,
    StatusPageSubscriptionsEnabledGuard,
    StatusPageSubscriberChannelAllowedGuard
  )
  @ApiParam({ name: 'slug', description: 'Status page slug.' })
  @ApiOperation({ summary: 'Subscribe to a status page', description: 'Subscribes an email or webhook target to status updates. Email subscribers must confirm.' })
  @ApiOkResponse({ schema: { type: 'object', properties: { status: { type: 'string', enum: ['pending_confirmation', 'confirmed'] } } } })
  async subscribe(
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: SubscribeToStatusPageDto
  ) {
    const existing = await this.subscriberService.findByTarget(
      statusPage.id,
      dto.channel,
      dto.target
    );

    // Re-subscribing after unsubscribing reuses the row and issues fresh
    // tokens; an already-confirmed subscriber is a silent no-op so the endpoint
    // never reveals who is on the list.
    if (existing) {
      if (existing.status === StatusPageSubscriberStatus.CONFIRMED) {
        return { status: 'pending_confirmation' };
      }

      const refreshed = await this.subscriberService.updateById(existing.id, {
        status: StatusPageSubscriberStatus.PENDING,
        componentIds: dto.componentIds?.length ? dto.componentIds : null,
        confirmationToken: randomBytes(24).toString('hex'),
        unsubscribedAt: null,
      });

      await this.notifier.sendConfirmation(statusPage, refreshed!);
      return { status: 'pending_confirmation' };
    }

    const subscriber = await this.subscriberService.create({
      statusPageId: statusPage.id,
      channel: dto.channel,
      target: dto.target,
      status: StatusPageSubscriberStatus.PENDING,
      componentIds: dto.componentIds?.length ? dto.componentIds : null,
      confirmationToken: randomBytes(24).toString('hex'),
      unsubscribeToken: randomBytes(24).toString('hex'),
    });

    await this.notifier.sendConfirmation(statusPage, subscriber);

    // Webhook-style channels have nobody to click a link, so confirming them
    // over the channel itself is not possible — they are live immediately.
    if (dto.channel !== StatusPageSubscriberChannel.EMAIL) {
      await this.subscriberService.updateById(subscriber.id, {
        status: StatusPageSubscriberStatus.CONFIRMED,
        confirmedAt: new Date(),
      });
      return { status: 'confirmed' };
    }

    return { status: 'pending_confirmation' };
  }

  @Post('subscriptions/confirm')
  @ApiOperation({ summary: 'Confirm a subscription', description: 'Confirms a pending email subscription using its token.' })
  @ApiOkResponse({ schema: { type: 'object', properties: { status: { type: 'string', example: 'confirmed' } } } })
  async confirm(@Body() dto: StatusPageSubscriptionTokenDto) {
    const subscriber = await this.subscriberService.findByConfirmationToken(dto.token);

    if (!subscriber) {
      throw new NotFoundException('This confirmation link is no longer valid');
    }

    await this.subscriberService.updateById(subscriber.id, {
      status: StatusPageSubscriberStatus.CONFIRMED,
      confirmedAt: new Date(),
    });

    return { status: 'confirmed' };
  }

  @Post('subscriptions/unsubscribe')
  @ApiOperation({ summary: 'Unsubscribe', description: 'Unsubscribes a target using its unsubscribe token. Idempotent.' })
  @ApiOkResponse({ schema: { type: 'object', properties: { status: { type: 'string', example: 'unsubscribed' } } } })
  async unsubscribe(@Body() dto: StatusPageSubscriptionTokenDto) {
    const subscriber = await this.subscriberService.findByUnsubscribeToken(dto.token);

    // Unsubscribing twice should feel the same as unsubscribing once.
    if (!subscriber) {
      return { status: 'unsubscribed' };
    }

    await this.subscriberService.updateById(subscriber.id, {
      status: StatusPageSubscriberStatus.UNSUBSCRIBED,
      unsubscribedAt: new Date(),
    });

    return { status: 'unsubscribed' };
  }
}
