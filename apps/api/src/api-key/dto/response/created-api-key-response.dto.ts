import { Expose } from 'class-transformer';
import { ApiKeyResponseDto } from './api-key-response.dto';

/**
 * The one response that carries the secret. It is never stored in plaintext,
 * so this is the only chance the caller gets to copy it.
 */
export class CreatedApiKeyResponseDto extends ApiKeyResponseDto {
  @Expose()
  token!: string;
}
