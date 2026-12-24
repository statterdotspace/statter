import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstanceSettingsOrm } from '@statter/database';
import { InstanceSettingsProvider } from './instance-settings.provider';
import { InstanceSettingsService } from './instance-settings.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([InstanceSettingsOrm])],
  providers: [InstanceSettingsService, InstanceSettingsProvider],
  exports: [InstanceSettingsService, InstanceSettingsProvider],
})
export class InstanceSettingsModule {}
