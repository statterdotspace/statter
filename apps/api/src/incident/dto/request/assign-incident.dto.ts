import { IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class AssignIncidentDto {
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  assigneeId!: string | null;
}
