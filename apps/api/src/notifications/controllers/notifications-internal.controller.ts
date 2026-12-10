import { Body, Controller, NotFoundException, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiOkResponse, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { NotificationChannel } from '@statter/database';
import { RedisService } from '../../core/modules/redis/redis.service';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import { NotificationsService } from '../services/notifications.service';
import { TelegramConnectDto } from '../dto/request/telegram-connect.dto';
import { SlackConnectDto } from '../dto/request/slack-connect.dto';
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { SWAGGER_AUTH } from '../../core/swagger/swagger.constants';
import { SuccessResponseDto } from '../../core/swagger/success-response.dto';

@ApiTags(SWAGGER_TAGS.INTERNAL)
@ApiSecurity(SWAGGER_AUTH.INTERNAL_API_KEY)
@SkipThrottle()
@Controller('notifications/internal')
@UseGuards(InternalApiKeyGuard)
export class NotificationsInternalController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly redisService: RedisService
  ) {}

  @Post('telegram/connect')
  @ApiOperation({
    summary: 'Connect Telegram (internal)',
    description:
      'Resolves a one-time connect token and stores the Telegram chat id. Called by the Telegram bot service.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async connectTelegram(@Body() dto: TelegramConnectDto) {
    const workspaceId = await this.redisService.get(`tg:connect:${dto.token}`);
    if (!workspaceId) {
      throw new NotFoundException('Invalid or expired token');
    }

    await this.redisService.del(`tg:connect:${dto.token}`);
    await this.notificationsService.upsert(workspaceId, NotificationChannel.TELEGRAM, {
      chatId: dto.chatId,
    });

    return { success: true };
  }

  @Post('slack/connect')
  @ApiOperation({
    summary: 'Connect Slack (internal)',
    description:
      'Stores a Slack incoming webhook for the workspace. Called by the Slack bot service.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async connectSlack(@Body() dto: SlackConnectDto) {
    await this.notificationsService.upsert(dto.workspaceId, NotificationChannel.SLACK, {
      webhookUrl: dto.webhookUrl,
      teamName: dto.teamName,
    });

    return { success: true };
  }
}
