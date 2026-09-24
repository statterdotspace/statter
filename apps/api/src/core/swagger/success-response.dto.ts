import { ApiProperty } from '@nestjs/swagger';

/** Generic acknowledgement returned by side-effecting endpoints. */
export class SuccessResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;
}
