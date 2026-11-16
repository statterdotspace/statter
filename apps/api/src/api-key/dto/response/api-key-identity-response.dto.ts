import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ApiKeyScope } from '@statter/database';

/**
 * What `GET /api-keys/verify` answers: the workspace a key belongs to and what
 * it may do. The CLI calls it to confirm a key before storing it.
 */
@Exclude()
export class ApiKeyIdentityResponseDto {
  @Expose()
  workspaceId!: string;

  @Expose()
  workspaceName!: string;

  @Expose()
  workspaceSlug!: string;

  @Expose()
  keyId!: string;

  @Expose()
  keyName!: string;

  @Expose()
  prefix!: string;

  @ApiProperty({ enum: ApiKeyScope, isArray: true })
  @Expose()
  scopes!: ApiKeyScope[];

  @Expose()
  expiresAt!: Date | null;
}
