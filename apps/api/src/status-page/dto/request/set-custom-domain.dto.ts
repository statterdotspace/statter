import { IsString, MaxLength, MinLength, Validate } from 'class-validator';
import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { isValidDomain } from '../../helpers/normalize-domain';

@ValidatorConstraint({ name: 'isPublicHostname', async: false })
class IsPublicHostnameConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidDomain(value);
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must be a valid hostname such as status.example.com`;
  }
}

export class SetCustomDomainDto {
  @IsString()
  @MinLength(4)
  @MaxLength(253)
  @Validate(IsPublicHostnameConstraint)
  customDomain!: string;
}
