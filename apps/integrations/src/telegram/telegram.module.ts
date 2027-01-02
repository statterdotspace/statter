import { Module } from '@nestjs/common';
import { StatterApiModule } from '../common/statter-api.module';
import { TelegramService } from './telegram.service';

@Module({
  imports: [StatterApiModule],
  providers: [TelegramService],
})
export class TelegramModule {}
