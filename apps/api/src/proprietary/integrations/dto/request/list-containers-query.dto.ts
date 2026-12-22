// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ListContainersQueryDto {
  /** Case-insensitive filter on the container name. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  query?: string;
}
