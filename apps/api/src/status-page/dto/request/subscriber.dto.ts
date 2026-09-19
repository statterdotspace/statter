import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { StatusPageSubscriberChannel, StatusPageSubscriberStatus } from '@statter/database';
import { IsSubscriberTarget } from '../../validators/is-subscriber-target.validator';

/**
 * Public subscribe request. `target` is validated per channel — what counts as
 * valid differs completely between an email address, a Slack webhook URL and a
 * Telegram chat id (see IsSubscriberTarget).
 */
export class SubscribeToStatusPageDto {
  @IsEnum(StatusPageSubscriberChannel)
  channel!: StatusPageSubscriberChannel;

  @IsString()
  @MinLength(1)
  @MaxLength(512)
  @IsSubscriberTarget()
  target!: string;

  /** Subscribe to specific components only. Omit to follow the whole page. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  componentIds?: string[];
}

export class StatusPageSubscriptionTokenDto {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  token!: string;
}

export class ListStatusPageSubscribersQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage: number = 20;

  @IsOptional()
  @IsEnum(StatusPageSubscriberChannel)
  channel?: StatusPageSubscriberChannel;

  @IsOptional()
  @IsEnum(StatusPageSubscriberStatus)
  status?: StatusPageSubscriberStatus;
}
