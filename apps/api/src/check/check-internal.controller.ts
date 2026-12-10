import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiAcceptedResponse, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { MonitorOrm } from '@statter/database';
import { InternalApiKeyGuard } from '../notifications/guards/internal-api-key.guard';
import { CurrentMonitor } from '../monitor/decorators/current-monitor.decorator';
import { SWAGGER_AUTH } from '../core/swagger/swagger.constants';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { CheckService } from './check.service';
import { CreateCheckResultDto } from './dto/request/create-check-result.dto';
import { CheckResultMonitorGuard } from './guards/check-result-monitor.guard';

/** Where the regional workers report what they measured. */
@ApiTags(SWAGGER_TAGS.INTERNAL)
@ApiSecurity(SWAGGER_AUTH.INTERNAL_API_KEY)
@SkipThrottle()
@Controller('checks/internal')
@UseGuards(InternalApiKeyGuard, CheckResultMonitorGuard)
export class CheckInternalController {
  constructor(private readonly checkService: CheckService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Ingest a check result (internal)',
    description:
      'Persists one check performed by a regional worker and emits the ingest event the incident and notification logic listens on.',
  })
  @ApiAcceptedResponse({ type: SuccessResponseDto })
  async ingest(@CurrentMonitor() monitor: MonitorOrm, @Body() dto: CreateCheckResultDto) {
    await this.checkService.ingestCheckResult(dto, monitor);
    return { success: true };
  }
}
