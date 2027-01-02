import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { StatterApiModule } from '../common/statter-api.module';
import { SlackService } from './slack.service';
import { SlackController } from './slack.controller';

@Module({
  imports: [HttpModule, StatterApiModule],
  controllers: [SlackController],
  providers: [SlackService],
})
export class SlackModule {}
