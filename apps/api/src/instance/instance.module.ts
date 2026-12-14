import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { InstanceAdminController } from './instance-admin.controller';
import { InstanceController } from './instance.controller';
import { InstanceBootstrapTask } from './tasks/instance-bootstrap.task';

@Module({
  imports: [UsersModule, AuthModule],
  controllers: [InstanceController, InstanceAdminController],
  providers: [InstanceBootstrapTask],
})
export class InstanceModule {}
