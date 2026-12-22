// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class IntegrationTestResponseDto {
  @Expose()
  ok!: boolean;

  @Expose()
  accountName!: string | null;

  /** A short reason without the provider's response body. */
  @Expose()
  error!: string | null;
}
