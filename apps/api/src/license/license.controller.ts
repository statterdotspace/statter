import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { EnumUserRole, InstanceLicenseOrm, UserOrm } from '@statter/database';
import { toDto, verifyLicense } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { VerificationCheck, VerificationType } from '../auth/constants/verification.constants';
import { LICENSE_VERIFICATION_REQUIRED_EVENT } from '../auth/events/license-verification-required.event';
import { VerificationCodeService } from '../auth/services/verification-code.service';
import { getEditionState } from '../core/lib/edition-state';
import { LICENSE_READ_THROTTLE, LICENSE_THROTTLE } from '../core/modules/throttler/throttler.constants';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiAuth } from '../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ActivateLicenseDto, DeactivateLicenseDto } from './dto/request/license.dto';
import { LicenseStatusResponseDto } from './dto/response/license-status-response.dto';
import { LICENSE_CHANGED_EVENT } from './events/license-changed.event';
import { LicenseServerClient, LicenseServerError } from './lib/license-server.client';
import { fingerprintLicense, openLicenseToken, sealLicenseToken } from './lib/license-token-codec';
import { LicenseService } from './license.service';
import { LicenseValidationTask } from './tasks/license-validation.task';

/**
 * Changing the license needs a fresh email OTP on top of the admin session. The license
 * key is never logged and never returned; the status exposes only its fingerprint.
 */
@ApiTags(SWAGGER_TAGS.LICENSE)
@ApiAuth()
@Auth(EnumUserRole.ADMIN)
@Controller('license')
export class LicenseController {
  private readonly logger = new Logger(LicenseController.name);

  constructor(
    private readonly licenseService: LicenseService,
    private readonly verificationCodeService: VerificationCodeService,
    private readonly client: LicenseServerClient,
    private readonly validationTask: LicenseValidationTask,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get('status')
  @Throttle(LICENSE_READ_THROTTLE)
  @ApiOperation({
    summary: 'Get the license status',
    description: 'Edition, validation state and the license fingerprint. Never the license key.',
  })
  @ApiOkResponse({ type: LicenseStatusResponseDto })
  async getStatus() {
    return this.buildStatus(await this.licenseService.ensureRow());
  }

  @Post('verification')
  @Throttle(LICENSE_THROTTLE)
  @ApiOperation({
    summary: 'Request a code to change the license',
    description: 'Emails a one-time code to the caller; required by activate and deactivate.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async requestVerification(@CurrentUser() user: UserOrm) {
    await this.eventEmitter.emitAsync(LICENSE_VERIFICATION_REQUIRED_EVENT, {
      identifier: user.email,
      type: VerificationType.LICENSE_CHANGE,
    });
    return { success: true };
  }

  @Post('activate')
  @Throttle(LICENSE_THROTTLE)
  @ApiOperation({
    summary: 'Activate a license',
    description:
      'Checks the key locally, registers this instance with the license server and stores the license.',
  })
  @ApiOkResponse({ type: LicenseStatusResponseDto })
  async activate(@CurrentUser() user: UserOrm, @Body() dto: ActivateLicenseDto) {
    await this.assertVerified(user, dto.code);

    const licenseKey = dto.licenseKey.trim();
    const local = verifyLicense(licenseKey, new Date());
    if (local.status === 'invalid') throw new BadRequestException('The license key is not valid');
    if (local.status === 'expired') throw new BadRequestException('The license has expired');

    const row = await this.licenseService.ensureRow();
    const now = new Date();

    // Replacing A with B: free A's activation first so it does not linger on the server.
    await this.deactivateOnServer(row);

    let token = licenseKey;
    try {
      const attestation = await this.client.call(
        'activate',
        { licenseKey, instanceId: row.instanceId },
        local.payload.lid
      );
      if (attestation.renewedToken) {
        const renewed = verifyLicense(attestation.renewedToken, now);
        if (renewed.status !== 'invalid' && renewed.payload.lid === local.payload.lid) {
          token = attestation.renewedToken;
        }
      }
    } catch (error) {
      throw this.toHttpException(error);
    }

    await this.licenseService.saveActivation({
      token: sealLicenseToken(token, this.secretsKey),
      fingerprint: fingerprintLicense(token),
      userId: user.id,
      activatedAt: now,
      validatedAt: now,
    });
    this.logger.log(`License ${fingerprintLicense(token)} activated by user ${user.id}`);

    await this.eventEmitter.emitAsync(LICENSE_CHANGED_EVENT);
    return this.buildStatus(await this.licenseService.ensureRow());
  }

  @Post('validate')
  @Throttle(LICENSE_THROTTLE)
  @ApiOperation({
    summary: 'Validate the license now',
    description: 'Forces a check against the license server instead of waiting for the daily one.',
  })
  @ApiOkResponse({ type: LicenseStatusResponseDto })
  async validate() {
    await this.validationTask.run();
    return this.buildStatus(await this.licenseService.ensureRow());
  }

  @Post('deactivate')
  @Throttle(LICENSE_THROTTLE)
  @ApiOperation({
    summary: 'Deactivate the license',
    description:
      'Frees the activation on the license server (best effort) and returns this instance to Community.',
  })
  @ApiOkResponse({ type: LicenseStatusResponseDto })
  async deactivate(@CurrentUser() user: UserOrm, @Body() dto: DeactivateLicenseDto) {
    await this.assertVerified(user, dto.code);

    const row = await this.licenseService.ensureRow();
    await this.deactivateOnServer(row);

    await this.licenseService.clear();
    this.logger.log(`License ${row.licenseFingerprint ?? ''} deactivated by user ${user.id}`);

    await this.eventEmitter.emitAsync(LICENSE_CHANGED_EVENT);
    return this.buildStatus(await this.licenseService.ensureRow());
  }

  /** Best effort: the old activation ages out on the server if this fails; never blocks. */
  private async deactivateOnServer(row: InstanceLicenseOrm): Promise<void> {
    if (!row.licenseToken) return;
    try {
      const token = openLicenseToken(row.licenseToken, this.secretsKey);
      const local = verifyLicense(token, new Date());
      if (local.status !== 'invalid') {
        await this.client.call(
          'deactivate',
          { licenseKey: token, instanceId: row.instanceId },
          local.payload.lid
        );
      }
    } catch (error) {
      this.logger.warn(
        `License server deactivation failed: ${error instanceof LicenseServerError ? error.code : 'unknown'}`
      );
    }
  }

  private get secretsKey(): string | undefined {
    return this.configService.get<string>('monitorSecrets.key');
  }

  private async assertVerified(user: UserOrm, code: string): Promise<void> {
    const check = await this.verificationCodeService.verify(
      user.email,
      code,
      VerificationType.LICENSE_CHANGE
    );
    if (check !== VerificationCheck.VERIFIED) {
      throw new UnauthorizedException('Otp code is invalid or expired.');
    }
  }

  private toHttpException(error: unknown): HttpException {
    const code = error instanceof LicenseServerError ? error.code : 'network';
    switch (code) {
      case 'activation_limit_reached':
        return new ConflictException('The activation limit for this license has been reached');
      case 'revoked':
        return new ForbiddenException('This license is not valid');
      case 'expired':
        return new BadRequestException('The license has expired');
      case 'unknown':
        return new BadRequestException('The license key is not valid');
      case 'rate_limited':
        return new HttpException(
          'The license server is busy, try again later',
          HttpStatus.TOO_MANY_REQUESTS
        );
      default:
        return new ServiceUnavailableException('The license server could not be reached');
    }
  }

  private buildStatus(row: InstanceLicenseOrm) {
    const edition = getEditionState();
    return toDto(LicenseStatusResponseDto, {
      edition: edition.edition,
      state: edition.state,
      features: edition.features,
      fingerprint: row.licenseFingerprint,
      expiresAt: edition.expiresAt,
      lastValidatedAt: row.lastValidatedAt,
      graceEndsAt: edition.graceEndsAt,
      instanceId: row.instanceId,
      lastValidationError: row.lastValidationError,
    });
  }
}
