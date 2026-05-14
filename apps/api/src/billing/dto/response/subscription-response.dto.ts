import { Exclude, Expose } from 'class-transformer';
import { SubscriptionStatus, WorkspacePlan } from '@statter/database';

@Exclude()
export class SubscriptionResponseDto {
  @Expose()
  plan!: WorkspacePlan;

  @Expose()
  status!: SubscriptionStatus;

  @Expose()
  currentPeriodEnd!: Date | null;

  @Expose()
  cancelAtPeriodEnd!: boolean;

  @Expose()
  hasPaymentMethod!: boolean;
}
