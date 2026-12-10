import { IsUUID } from 'class-validator';

export class CreateExternalIssueDto {
  /** Issue tracker target to file the incident into. */
  @IsUUID('4')
  targetId!: string;
}
