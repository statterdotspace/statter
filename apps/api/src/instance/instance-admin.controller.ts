import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { EnumUserRole } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { VerificationCodeService } from '../auth/services/verification-code.service';
import { SelfHostedOnlyGuard } from '../core/guards/self-hosted-only.guard';
import { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import { isMailConfigured } from '../core/modules/mailer/is-mail-configured';
import { DEFAULT_THROTTLE } from '../core/modules/throttler/throttler.constants';
import { ApiAuth } from '../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { PendingVerificationResponseDto } from './dto/response/pending-verification-response.dto';

@ApiTags(SWAGGER_TAGS.INSTANCE)
@ApiAuth()
@Auth(EnumUserRole.ADMIN)
@UseGuards(SelfHostedOnlyGuard)
@Controller('instance')
export class InstanceAdminController {
  constructor(
    private readonly settings: InstanceSettingsProvider,
    private readonly verificationCodeService: VerificationCodeService
  ) {}

  @Get('pending-verifications')
  @Throttle({ default: DEFAULT_THROTTLE })
  @ApiOperation({
    summary: 'List pending registration codes',
    description:
      'Self-hosted without outgoing mail: the registration codes of people waiting to confirm their email, so the instance owner can pass them on. Empty when mail is configured. Administrators only; not available on the cloud.',
  })
  @ApiOkResponse({ type: [PendingVerificationResponseDto] })
  @ApiForbiddenResponse({ description: 'Caller is not an instance administrator.' })
  async getPendingVerifications() {
    if (isMailConfigured(this.settings.snapshot().mail)) return [];

    const codes = await this.verificationCodeService.listDisplayCodes();
    return codes.map((entry) => toDto(PendingVerificationResponseDto, entry));
  }
}
