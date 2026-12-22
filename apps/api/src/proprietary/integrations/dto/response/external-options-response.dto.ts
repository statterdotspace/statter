// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
export class ExternalOptionResponseDto {
  @Expose()
  id!: string;

  @Expose()
  name!: string;
}

@Exclude()
export class ExternalContainerResponseDto extends ExternalOptionResponseDto {
  @Expose()
  isPrivate!: boolean | null;
}

@Exclude()
export class ExternalFieldOptionsResponseDto {
  @Expose()
  @Type(() => ExternalOptionResponseDto)
  labels!: ExternalOptionResponseDto[];
}
