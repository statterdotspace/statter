import { NotificationChannel, QuietHours } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class NotificationResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  channel!: NotificationChannel;

  @Expose()
  name!: string | null;

  @Expose()
  config!: Record<string, unknown>;

  @Expose()
  enabled!: boolean;

  @Expose()
  quietHours!: QuietHours | null;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
