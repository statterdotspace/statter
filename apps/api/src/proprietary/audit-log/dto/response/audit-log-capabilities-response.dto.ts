// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class AuditLogCapabilitiesResponseDto {
  @Expose()
  enabled!: boolean;

  @Expose()
  retentionDays!: number;

  @Expose()
  export!: boolean;
}
