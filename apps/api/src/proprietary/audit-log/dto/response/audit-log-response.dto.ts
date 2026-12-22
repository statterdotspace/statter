// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { AuditLogUserType } from '@statter/database';

@Exclude()
export class AuditLogResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @ApiProperty({ enum: AuditLogUserType })
  @Expose()
  userType!: AuditLogUserType;

  @Expose()
  userId!: string | null;

  @Expose()
  userEmail!: string | null;

  @Expose()
  action!: string;

  @Expose()
  targetType!: string | null;

  @Expose()
  targetId!: string | null;

  @Expose()
  targetLabel!: string | null;

  @Expose()
  metadata!: Record<string, unknown> | null;

  @Expose()
  ip!: string | null;

  @Expose()
  userAgent!: string | null;

  @Expose()
  createdAt!: Date;
}
