import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckJobBatchAck, CheckJobPayload } from '@statter/utils';
import { CheckRunnerService } from './check-runner.service';
import { RunChecksDto } from './dto/run-checks.dto';
import { InternalApiKeyGuard } from './guards/internal-api-key.guard';

/** The worker's whole HTTP surface. The dispatch acks as soon as jobs are queued. */
@Controller()
export class WorkerController {
  constructor(
    private readonly configService: ConfigService,
    private readonly checkRunnerService: CheckRunnerService
  ) {}

  @Post('internal/checks')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(InternalApiKeyGuard)
  run(@Body() dto: RunChecksDto): CheckJobBatchAck {
    return this.checkRunnerService.accept(dto.jobs as unknown as CheckJobPayload[]);
  }

  /** Nothing about any monitor, so no key needed. */
  @Get('health')
  health() {
    return { status: 'ok', region: this.configService.getOrThrow<string>('worker.region') };
  }
}
