import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { StatterApiClient } from './statter-api.client';

@Module({
  imports: [HttpModule],
  providers: [StatterApiClient],
  exports: [StatterApiClient],
})
export class StatterApiModule {}
