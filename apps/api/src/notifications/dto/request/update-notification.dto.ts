import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class UpdateNotificationDto {
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @IsBoolean()
  @IsOptional()
  enabled?: boolean;
}
