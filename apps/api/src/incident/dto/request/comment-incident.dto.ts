import { IsString, MaxLength, MinLength } from 'class-validator';

export class CommentIncidentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  message!: string;
}
