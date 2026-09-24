import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonitorTagOrm, TagOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { TagController } from './tag.controller';
import { TagService } from './tag.service';
import { TagExistsGuard } from './guards/tag-exists.guard';

@Module({
  imports: [TypeOrmModule.forFeature([TagOrm, MonitorTagOrm]), WorkspaceModule],
  controllers: [TagController],
  providers: [TagService, TagExistsGuard],
  exports: [TagService],
})
export class TagModule {}
