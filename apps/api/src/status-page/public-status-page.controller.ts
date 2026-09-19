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
import { Response } from 'express';
import { randomBytes } from 'crypto';
import {
  StatusPageDomainStatus,
  StatusPageOrm,
  StatusPageSubscriberChannel,
  StatusPageSubscriberStatus,
  StatusPageVisibility,
} from '@statter/database';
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

/**
 * Unauthenticated endpoints backing the public page. Everything here is
 * resolved by slug or by verified custom domain, and gated by the page's own
 * visibility settings rather than by workspace membership.
 */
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
  async resolveDomain(@Query('domain') domain: string) {
    const page = await this.statusPageService.findByCustomDomain(formatDomain(domain));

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
  getAccess(@CurrentStatusPage() statusPage: StatusPageOrm) {
    return {
      name: statusPage.name,
      visibility: statusPage.visibility,
      logoUrl: statusPage.logoUrl,
      brandColor: statusPage.brandColor,
      defaultTheme: statusPage.defaultTheme,
    };
  }

  /** Exchanges a password for a cookie that unlocks subsequent requests. */
  @Post(':slug/unlock')
  @UseGuards(PublicStatusPageExistsGuard)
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
  getSnapshot(@CurrentStatusPage() statusPage: StatusPageOrm) {
    return this.snapshotService.build(statusPage);
  }

  @Get(':slug/feed.rss')
  @UseGuards(PublicStatusPageExistsGuard, StatusPageAccessGuard, PublicStatusPageCapabilityGuard)
  @RequiresStatusPageCapability('rssFeed')
  @Header('Content-Type', 'application/rss+xml; charset=utf-8')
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
