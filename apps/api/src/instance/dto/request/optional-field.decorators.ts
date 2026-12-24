import { applyDecorators } from '@nestjs/common';
import { ValidateIf } from 'class-validator';

/**
 * Absent means "leave as is"; anything present, `null` included, is validated. `@IsOptional()` is
 * not used on purpose: it skips `null` as well, which would let `null` through unchecked.
 */
export const PatchField = () => applyDecorators(ValidateIf((_object, value) => value !== undefined));

/**
 * For clearable fields: absent keeps, `null` clears, a string replaces. Only a present, non-null
 * value is validated, so an empty string still fails its `MinLength(1)` (400) and cannot clear.
 */
export const NullablePatchField = () =>
  applyDecorators(ValidateIf((_object, value) => value !== undefined && value !== null));
