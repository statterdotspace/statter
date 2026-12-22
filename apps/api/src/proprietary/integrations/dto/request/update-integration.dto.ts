// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateIntegrationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}
