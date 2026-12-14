import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class PendingVerificationResponseDto {
  @Expose()
  @ApiProperty({ example: 'new.user@example.com' })
  email!: string;

  @Expose()
  @ApiProperty({
    description: 'The 6-digit registration code to hand to this person.',
    example: '123456',
  })
  code!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;
}
