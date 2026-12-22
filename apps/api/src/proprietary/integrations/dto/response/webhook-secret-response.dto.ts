// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class WebhookSecretResponseDto {
  @Expose()
  webhookUrl!: string;

  @Expose()
  webhookSecret!: string;
}
