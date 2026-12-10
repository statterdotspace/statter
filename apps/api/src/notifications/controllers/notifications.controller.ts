import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { NotificationOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import * as crypto from 'crypto';
import { Auth } from '../../auth/decorators/auth.decorator';
import { RedisService } from '../../core/modules/redis/redis.service';
import { CurrentWorkspace } from '../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../workspace/guards/workspace-write.guard';
import { CurrentNotification } from '../decorators/current-notification.decorator';
import { CreateNotificationDto } from '../dto/request/create-notification.dto';
import { UpdateNotificationDto } from '../dto/request/update-notification.dto';
import { NotificationChannelCapabilitiesResponseDto } from '../dto/response/notification-channel-capabilities-response.dto';
import { NotificationResponseDto } from '../dto/response/notification-response.dto';
import { NotificationChannelPlanGuard } from '../guards/notification-channel-plan.guard';
import { NotificationTargetUniqueGuard } from '../guards/notification-target-unique.guard';
import { NotificationExistsGuard } from '../guards/notification-exists.guard';
import { NotificationsService } from '../services/notifications.service';
import { NotificationsDispatcher } from '../notifications.dispatcher';
import { buildSampleNotificationPayload } from '../helpers/build-sample-payload';
import { CHAT_NOTIFICATION_CHANNELS } from '../../billing/constants/notification-channel-capabilities.constant';
import { getNotificationChannelCapabilities } from '../../billing/helpers/get-notification-channel-capabilities';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../core/swagger/swagger.decorators';

const TELEGRAM_CONNECT_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

@ApiTags(SWAGGER_TAGS.NOTIFICATIONS)
@ApiWorkspaceScoped()
@Controller('notifications')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly dispatcher: NotificationsDispatcher,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService
  ) {}

  // ─── Notifications CRUD ───────────────────────────────────────────────────

  @Post()
  @UseGuards(WorkspaceWriteGuard, NotificationChannelPlanGuard, NotificationTargetUniqueGuard)
  @ApiOperation({
    summary: 'Create a notification channel',
    description:
      'Adds a notification destination (email, Slack, Telegram, …). Requires write access.',
  })
  @ApiOkResponse({ type: NotificationResponseDto })
  async create(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: CreateNotificationDto) {
    const notification = await this.notificationsService.create({
      workspaceId: workspace.id,
      channel: dto.channel,
      name: dto.name ?? null,
      config: dto.config,
      enabled: dto.enabled ?? true,
      quietHours: dto.quietHours ?? null,
    });

    return toDto(NotificationResponseDto, notification);
  }

  @Get()
  @ApiOperation({
    summary: 'List notification channels',
    description: 'All notification destinations for the workspace.',
  })
  @ApiOkResponse({ type: NotificationResponseDto, isArray: true })
  async list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const notifications = await this.notificationsService.findAllByWorkspaceId(workspace.id);
    return notifications.map((i) => toDto(NotificationResponseDto, i));
  }

  @Get(':notificationId')
  @UseGuards(NotificationExistsGuard)
  @ApiParam({ name: 'notificationId', format: 'uuid', description: 'Notification channel id.' })
  @ApiOperation({ summary: 'Get a notification channel by id' })
  @ApiOkResponse({ type: NotificationResponseDto })
  getById(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm
  ) {
    return toDto(NotificationResponseDto, notification);
  }

  @Patch(':notificationId')
  @UseGuards(WorkspaceWriteGuard, NotificationExistsGuard)
  @ApiParam({ name: 'notificationId', format: 'uuid', description: 'Notification channel id.' })
  @ApiOperation({
    summary: 'Update a notification channel',
    description:
      'Updates channel config, name, enabled state or quiet hours. Requires write access.',
  })
  @ApiOkResponse({ type: NotificationResponseDto })
  async update(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm,
    @Body() dto: UpdateNotificationDto
  ) {
    const updated = await this.notificationsService.update(notification.id, {
      ...dto,
      quietHours: dto.quietHours ?? null,
    });
    return toDto(NotificationResponseDto, updated!);
  }

  @Delete(':notificationId')
  @UseGuards(WorkspaceWriteGuard, NotificationExistsGuard)
  @ApiParam({ name: 'notificationId', format: 'uuid', description: 'Notification channel id.' })
  @ApiOperation({
    summary: 'Delete a notification channel',
    description: 'Removes the notification destination. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm
  ) {
    await this.notificationsService.delete(notification.id);
    return { success: true };
  }

  /**
   * Sends a clearly-labelled sample through this one destination, so a channel
   * is proven to work before an actual outage is the thing that tests it.
   */
  @Post(':notificationId/test')
  @UseGuards(WorkspaceWriteGuard, NotificationExistsGuard)
  @ApiParam({ name: 'notificationId', format: 'uuid', description: 'Notification channel id.' })
  @ApiOperation({
    summary: 'Send a test notification',
    description:
      'Sends a clearly-labelled sample through this destination so it is proven to work. Requires write access.',
  })
  @ApiOkResponse({ description: 'Delivery result for the test notification.' })
  async test(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentNotification() notification: NotificationOrm
  ) {
    return this.dispatcher.sendTest(notification, buildSampleNotificationPayload(workspace.id));
  }

  /**
   * What the workspace's plan allows when picking a channel. The dashboard
   * renders its locked cards from this rather than duplicating the matrix.
   */
  @Get('channels/capabilities')
  @ApiOperation({
    summary: 'Notification channel capabilities',
    description:
      'Whether team-chat destinations may be connected on the current plan, and which channels that governs.',
  })
  @ApiOkResponse({ type: NotificationChannelCapabilitiesResponseDto })
  getChannelCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const { chatChannels } = getNotificationChannelCapabilities(getWorkspacePlan(workspace));

    return toDto(NotificationChannelCapabilitiesResponseDto, {
      chatChannels,
      gatedChannels: CHAT_NOTIFICATION_CHANNELS,
    });
  }

  // ─── Connection links ─────────────────────────────────────────────────────

  @Get('telegram/connect-link')
  @ApiOperation({
    summary: 'Telegram connect link',
    description: 'Returns a one-time deep link to connect a Telegram chat to the workspace.',
  })
  @ApiOkResponse({
    schema: { type: 'object', properties: { url: { type: 'string', format: 'uri' } } },
  })
  async getTelegramConnectLink(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const token = crypto.randomBytes(16).toString('hex');
    await this.redisService.set(`tg:connect:${token}`, workspace.id, TELEGRAM_CONNECT_TOKEN_TTL_MS);
    const botUsername = this.configService.getOrThrow<string>('telegram.botUsername');
    return { url: `https://t.me/${botUsername}?start=${token}` };
  }

  @Get('slack/oauth-url')
  @ApiOperation({
    summary: 'Slack OAuth URL',
    description: 'Returns the Slack OAuth authorize URL for connecting an incoming webhook.',
  })
  @ApiOkResponse({
    schema: { type: 'object', properties: { url: { type: 'string', format: 'uri' } } },
  })
  async getSlackOAuthUrl(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const clientId = this.configService.getOrThrow<string>('slack.clientId');
    const redirectUri = this.configService.getOrThrow<string>('slack.redirectUri');
    const scope = 'incoming-webhook';
    const url =
      `https://slack.com/oauth/v2/authorize` +
      `?client_id=${clientId}` +
      `&scope=${scope}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&state=${workspace.id}`;
    return { url };
  }
}
