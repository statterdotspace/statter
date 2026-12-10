import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IntegrationTargetOrm } from '@statter/database';
import { IntegrationTargetService } from './services/integration-target.service';

@Module({
  imports: [TypeOrmModule.forFeature([IntegrationTargetOrm])],
  providers: [IntegrationTargetService],
  exports: [IntegrationTargetService],
})
export class IntegrationTargetModule {}
