import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ApiKeyScope } from '@statter/database';

export type ApiKeyStatus = 'active' | 'expired' | 'revoked';

const getStatus = (obj: { revokedAt?: Date | null; expiresAt?: Date | null }): ApiKeyStatus => {
  if (obj.revokedAt) return 'revoked';
  if (obj.expiresAt && obj.expiresAt.getTime() <= Date.now()) return 'expired';
  return 'active';
};

@Exclude()
export class ApiKeyResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  name!: string;

  @Expose()
  prefix!: string;

  @Expose()
  last4!: string;

  @ApiProperty({ enum: ApiKeyScope, isArray: true })
  @Expose()
  scopes!: ApiKeyScope[];

  @Expose()
  lastUsedAt!: Date | null;

  @Expose()
  expiresAt!: Date | null;

  @Expose()
  revokedAt!: Date | null;

  @Expose()
  createdById!: string | null;

  @ApiProperty({ enum: ['active', 'expired', 'revoked'] })
  @Expose()
  @Transform(({ obj }) => getStatus(obj as { revokedAt?: Date | null; expiresAt?: Date | null }))
  status!: ApiKeyStatus;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
