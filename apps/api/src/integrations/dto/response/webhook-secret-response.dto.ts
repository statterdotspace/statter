import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class WebhookSecretResponseDto {
  @Expose()
  webhookUrl!: string;

  @Expose()
  webhookSecret!: string;
}
