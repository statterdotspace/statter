import { HttpStatus, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Bot } from 'grammy';
import { StatterApiClient } from '../common/statter-api.client';

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private bot!: Bot;

  private readonly botToken: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly statterApi: StatterApiClient
  ) {
    this.botToken = this.configService.getOrThrow<string>('TELEGRAM_BOT_TOKEN');
  }

  onModuleInit() {
    this.bot = new Bot(this.botToken);

    this.bot.command('start', async (ctx) => {
      const token = ctx.match?.trim();
      const chatId = String(ctx.chat.id);

      if (!token) {
        await ctx.reply(
          '👋 Hello! To connect this chat to your Statter workspace, click "Connect Telegram" in your workspace settings.'
        );
        return;
      }

      try {
        await this.statterApi.post('/notifications/internal/telegram/connect', { token, chatId });

        await ctx.reply(
          '✅ Successfully connected! You will now receive monitor alerts in this chat.'
        );
      } catch (error: unknown) {
        this.logger.error('Failed to connect workspace', error);
        const isNotFound =
          (error as { response?: { status?: number } })?.response?.status === HttpStatus.NOT_FOUND;

        await ctx.reply(
          isNotFound
            ? '❌ The connection link has expired. Please generate a new one from your workspace settings.'
            : '❌ Something went wrong. Please try again later.'
        );
      }
    });

    this.bot.catch((err) => {
      this.logger.error('Grammy error', err);
    });

    void this.bot.start();
    this.logger.log('Telegram bot started (long polling)');
  }

  async onModuleDestroy() {
    await this.bot?.stop();
  }
}
