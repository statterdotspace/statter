import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ApiKeyScope } from '@statter/database';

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
