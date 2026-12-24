import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { InstanceSettingsResponseDto } from './instance-settings-response.dto';

export const MAIL_TEST_STATUSES = ['sent', 'failed', 'skipped'] as const;
export type MailTestStatus = (typeof MAIL_TEST_STATUSES)[number];

@Exclude()
export class MailTestResultResponseDto {
  @Expose()
  @ApiProperty({
    enum: MAIL_TEST_STATUSES,
    description:
      '`sent`: the test email went out. `failed`: it did not, but `force` saved the settings anyway. `skipped`: the mail driver is `log`, nothing to test.',
  })
  status!: MailTestStatus;

  @Expose()
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'EAUTH',
    description: 'Short error code when `failed` (never a message).',
  })
  code!: string | null;
}

@Exclude()
export class UpdateMailSettingsResponseDto {
  @Expose()
  @Type(() => InstanceSettingsResponseDto)
  @ApiProperty({ type: InstanceSettingsResponseDto })
  settings!: InstanceSettingsResponseDto;

  @Expose()
  @Type(() => MailTestResultResponseDto)
  @ApiProperty({ type: MailTestResultResponseDto })
  test!: MailTestResultResponseDto;
}
