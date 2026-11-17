import { Expose } from 'class-transformer';
import { ApiKeyResponseDto } from './api-key-response.dto';

export class CreatedApiKeyResponseDto extends ApiKeyResponseDto {
  @Expose()
  token!: string;
}
