import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstanceLicenseOrm } from '@statter/database';
import { AuthModule } from '../auth/auth.module';
import { LicenseServerClient } from './lib/license-server.client';
import { LicenseController } from './license.controller';
import { LicenseService } from './license.service';
import { EditionStateRefresher } from './listeners/edition-state.refresher';
import { LicenseValidationTask } from './tasks/license-validation.task';

@Module({
  imports: [TypeOrmModule.forFeature([InstanceLicenseOrm]), AuthModule],
  controllers: [LicenseController],
  providers: [LicenseService, LicenseServerClient, LicenseValidationTask, EditionStateRefresher],
})
export class LicenseModule {}
