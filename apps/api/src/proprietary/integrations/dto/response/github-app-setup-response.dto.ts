// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class GithubAppSetupResponseDto {
  @Expose()
  connectionId!: string;

  /** Where to send the browser. */
  @Expose()
  url!: string;

  /** Set: POST it to `url` as the `manifest` form field. Null: just navigate to `url`. */
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  @Expose()
  manifest!: Record<string, unknown> | null;

  @Expose()
  state!: string;
}
