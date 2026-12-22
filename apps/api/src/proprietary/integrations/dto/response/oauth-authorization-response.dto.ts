// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class OauthAuthorizationResponseDto {
  @Expose()
  connectionId!: string;

  /** The tracker's authorization page — send the browser there. */
  @Expose()
  url!: string;
}
