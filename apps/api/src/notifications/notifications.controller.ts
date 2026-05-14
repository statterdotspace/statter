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
import { ConfigService } from '@nestjs/config';
import { NotificationOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import * as crypto from 'crypto';
import { Auth } from '../auth/decorators/auth.decorator';
import { RedisService } from '../core/modules/redis/redis.service';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentNotification } from './decorators/current-notification.decorator';
import { CreateNotificationDto } from './dto/request/create-notification.dto';
import { UpdateNotificationDto } from './dto/request/update-notification.dto';
import { NotificationResponseDto } from './dto/response/notification-response.dto';
import { NotificationChannelUniqueGuard } from './guards/notification-channel-unique.guard';
import { NotificationExistsGuard } from './guards/notification-exists.guard';
import { NotificationsService } from './notifications.service';

const TELEGRAM_CONNECT_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

@Controller('notifications')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService
  ) {}

  // ─── Notifications CRUD ───────────────────────────────────────────────────

  @Post()
  @UseGuards(WorkspaceWriteGuard, NotificationChannelUniqueGuard)
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: CreateNotificationDto
  ) {
    const notification = await this.notificationsService.create({
      workspaceId: workspace.id,
      channel: dto.channel,
      config: dto.config,
      enabled: dto.enabled ?? true,
    });

    return toDto(NotificationResponseDto, notification);
  }

  @Get()
  async list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const notifications = await this.notificationsService.findAllByWorkspaceId(workspace.id);
    return notifications.map((i) => toDto(NotificationResponseDto, i));
  }

  @Get(':notificationId')
  @UseGuards(NotificationExistsGuard)
  getById(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm
  ) {
    return toDto(NotificationResponseDto, notification);
  }

  @Patch(':notificationId')
  @UseGuards(WorkspaceWriteGuard, NotificationExistsGuard)
  async update(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm,
    @Body() dto: UpdateNotificationDto
  ) {
    const updated = await this.notificationsService.update(notification.id, dto);
    return toDto(NotificationResponseDto, updated!);
  }

  @Delete(':notificationId')
  @UseGuards(WorkspaceWriteGuard, NotificationExistsGuard)
  async remove(
    @Param('notificationId', ParseUUIDPipe) _notificationId: string,
    @CurrentNotification() notification: NotificationOrm
  ) {
    await this.notificationsService.delete(notification.id);
    return { success: true };
  }

  // ─── Connection links ─────────────────────────────────────────────────────

  @Get('telegram/connect-link')
  async getTelegramConnectLink(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const token = crypto.randomBytes(16).toString('hex');
    await this.redisService.set(
      `tg:connect:${token}`,
      workspace.id,
      TELEGRAM_CONNECT_TOKEN_TTL_MS
    );
    const botUsername = this.configService.getOrThrow<string>('telegram.botUsername');
    return { url: `https://t.me/${botUsername}?start=${token}` };
  }

  @Get('slack/oauth-url')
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
