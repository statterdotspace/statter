import { NotificationChannel } from '@statter/database';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class NotificationChannelCapabilitiesResponseDto {
  /** Whether team-chat destinations may be connected on the current plan. */
  @Expose()
  chatChannels!: boolean;

  /** The channels `chatChannels` governs, so the dashboard locks exactly those. */
  @Expose()
  gatedChannels!: NotificationChannel[];
}
