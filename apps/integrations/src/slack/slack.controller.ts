import { BadRequestException, Controller, Get, Query, Redirect } from '@nestjs/common';
import { SlackService } from './slack.service';

@Controller('slack')
export class SlackController {
  constructor(private readonly slackService: SlackService) {}

  @Get('callback')
  @Redirect()
  async callback(@Query('code') code: string, @Query('state') workspaceId: string) {
    if (!code || !workspaceId) {
      throw new BadRequestException('Missing code or state');
    }

    const redirectUrl = await this.slackService.handleCallback(code, workspaceId);
    return { url: redirectUrl };
  }
}
