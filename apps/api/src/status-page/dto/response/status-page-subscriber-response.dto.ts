import { Exclude, Expose, Transform } from 'class-transformer';
import { StatusPageSubscriberChannel, StatusPageSubscriberStatus } from '@statter/database';

@Exclude()
export class StatusPageSubscriberResponseDto {
  @Expose() id!: string;
  @Expose() statusPageId!: string;
  @Expose() channel!: StatusPageSubscriberChannel;

  /**
   * Masked before it leaves the API. Operators manage the list, but they have
   * no reason to read every subscriber's full address or webhook secret.
   */
  @Expose()
  @Transform(({ obj }) => maskTarget(obj as { channel: string; target: string }))
  target!: string;

  @Expose() status!: StatusPageSubscriberStatus;
  @Expose() componentIds!: string[] | null;
  @Expose() confirmedAt!: Date | null;
  @Expose() createdAt!: Date;
}

const maskTarget = ({ channel, target }: { channel: string; target: string }): string => {
  if (channel === StatusPageSubscriberChannel.EMAIL) {
    const [local, domain] = target.split('@');
    if (!domain) return '•••';
    const head = local.slice(0, 2);
    return `${head}${'•'.repeat(Math.max(1, local.length - 2))}@${domain}`;
  }

  // Webhook URLs and chat ids: keep just enough to tell two entries apart.
  return `${target.slice(0, 12)}…${target.slice(-4)}`;
};
