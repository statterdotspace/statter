import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiKeyOrm } from '@statter/database';
import { WorkspaceModule } from '../workspace/workspace.module';
import { ApiKeyController } from './api-key.controller';
import { ApiKeyIdentityController } from './api-key-identity.controller';
import { ApiKeyService } from './api-key.service';
import { ApiKeyAuthGuard } from './guards/api-key-auth.guard';
import { ApiKeyExistsGuard } from './guards/api-key-exists.guard';
import { ApiKeyLimitGuard } from './guards/api-key-limit.guard';
import { ApiKeyScopesGuard } from './guards/api-key-scopes.guard';

@Module({
  imports: [TypeOrmModule.forFeature([ApiKeyOrm]), WorkspaceModule],
  controllers: [ApiKeyController, ApiKeyIdentityController],
  providers: [
    ApiKeyService,
    ApiKeyAuthGuard,
    ApiKeyExistsGuard,
    ApiKeyLimitGuard,
    ApiKeyScopesGuard,
  ],
  exports: [ApiKeyService],
})
export class ApiKeyModule {}
