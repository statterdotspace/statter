import { IsBoolean, IsIn, IsInt, Max, Min } from 'class-validator';

/**
 * Degradation treated as the outage it usually becomes: when the budget is
 * broken for `forConsecutiveChecks` in a row, an incident opens and notifies
 * exactly as a hard failure would.
 */
export class LatencyBudgetDto {
  @IsBoolean()
  enabled!: boolean;

  @IsIn([50, 75, 90, 95, 99])
  percentile!: 50 | 75 | 90 | 95 | 99;

  @IsInt()
  @Min(1)
  @Max(120000)
  thresholdMs!: number;

  @IsInt()
  @Min(1)
  @Max(20)
  forConsecutiveChecks!: number;
}
