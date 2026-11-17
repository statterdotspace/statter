import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ApiKeyCapabilitiesResponseDto {
  @Expose()
  maxKeys!: number;

  @Expose()
  maxExpiryDays!: number;

  @Expose()
  used!: number;
}
