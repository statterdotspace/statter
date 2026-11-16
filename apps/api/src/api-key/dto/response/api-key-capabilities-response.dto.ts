import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ApiKeyCapabilitiesResponseDto {
  /** 0 means the current plan has no programmatic access at all. */
  @Expose()
  maxKeys!: number;

  /** Upper bound for a key's requested lifetime, in days. */
  @Expose()
  maxExpiryDays!: number;

  /** Active keys the workspace already has, so the UI can show "3 of 10". */
  @Expose()
  used!: number;
}
