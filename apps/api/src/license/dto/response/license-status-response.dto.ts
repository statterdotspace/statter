import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import type { EditionName, EditionStateName } from '@statter/utils';

export const EDITION_STATE_NAMES = [
  'none',
  'invalid',
  'active',
  'grace',
  'offline_expired',
  'expired',
  'revoked',
] as const;

@Exclude()
export class LicenseStatusResponseDto {
  @Expose()
  @ApiProperty({ enum: ['community', 'enterprise'] })
  edition!: EditionName;

  @Expose()
  @ApiProperty({ enum: EDITION_STATE_NAMES })
  state!: EditionStateName;

  @Expose()
  @ApiProperty({ type: [String], description: 'Licensed features currently unlocked.' })
  features!: string[];

  @Expose()
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Short hash identifying the stored license. The key itself is never returned.',
  })
  fingerprint!: string | null;

  @Expose()
  @ApiProperty({ type: Date, nullable: true })
  expiresAt!: Date | null;

  @Expose()
  @ApiProperty({ type: Date, nullable: true })
  lastValidatedAt!: Date | null;

  @Expose()
  @ApiProperty({ type: Date, nullable: true, description: 'End of the offline grace period.' })
  graceEndsAt!: Date | null;

  @Expose()
  @ApiProperty({ description: 'Identifier of this instance, as seen by the license server.' })
  instanceId!: string;

  @Expose()
  @ApiProperty({ type: String, nullable: true, description: 'Code of the last failed validation.' })
  lastValidationError!: string | null;
}
