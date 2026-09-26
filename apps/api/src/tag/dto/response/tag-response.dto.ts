import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class TagResponseDto {
  @Expose()
  id!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  name!: string;

  @Expose()
  color?: string | null;

  @Expose()
  monitorCount?: number;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
