import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
export class StatusPageComponentResponseDto {
  @Expose() id!: string;
  @Expose() statusPageId!: string;
  @Expose() groupId!: string | null;
  @Expose() monitorId!: string | null;
  @Expose() name!: string;
  @Expose() description!: string | null;
  @Expose() position!: number;
  @Expose() showUptime!: boolean;
  @Expose() isVisible!: boolean;
  @Expose() createdAt!: Date;
  @Expose() updatedAt!: Date;
}

@Exclude()
export class StatusPageGroupResponseDto {
  @Expose() id!: string;
  @Expose() statusPageId!: string;
  @Expose() name!: string;
  @Expose() description!: string | null;
  @Expose() position!: number;
  @Expose() collapsedByDefault!: boolean;
  @Expose() createdAt!: Date;
  @Expose() updatedAt!: Date;
}

/** Full layout of a page: groups in order, plus every component. */
@Exclude()
export class StatusPageLayoutResponseDto {
  @Expose()
  @Type(() => StatusPageGroupResponseDto)
  groups!: StatusPageGroupResponseDto[];

  @Expose()
  @Type(() => StatusPageComponentResponseDto)
  components!: StatusPageComponentResponseDto[];
}
