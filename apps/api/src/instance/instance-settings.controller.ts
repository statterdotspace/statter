import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { EnumUserRole, UserOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { verifyPassword } from '../auth/helpers/password.helpers';
import { SelfHostedOnlyGuard } from '../core/guards/self-hosted-only.guard';
import {
  INSTANCE_SETTINGS_CHANGED_EVENT,
  type InstanceSettingsChangedEvent,
} from '../core/modules/instance-settings/events/instance-settings-changed.event';
import { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import {
  InstanceSettingsService,
  type InstanceSettingsPatch,
} from '../core/modules/instance-settings/instance-settings.service';
import type {
  InstanceSettingsSnapshot,
  OAuthProviderName,
} from '../core/modules/instance-settings/instance-settings.types';
import { getSettingsKeyring } from '../core/modules/instance-settings/lib/settings-secrets';
import {
  buildMail,
  fingerprintSnapshot,
  snapshotFromRow,
} from '../core/modules/instance-settings/lib/settings-snapshot';
import { isMailConfigured } from '../core/modules/mailer/is-mail-configured';
import { SMTP_HOST_BLOCKED } from '../core/modules/mailer/smtp-host-guard';
import {
  INSTANCE_SETTINGS_READ_THROTTLE,
  INSTANCE_SETTINGS_THROTTLE,
  MAIL_TEST_THROTTLE,
} from '../core/modules/throttler/throttler.constants';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiAuth } from '../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { UsersService } from '../users/users.service';
import { UpdateMailSettingsDto } from './dto/request/update-mail-settings.dto';
import { UpdateOAuthSettingsDto } from './dto/request/update-oauth-settings.dto';
import { UpdateRegistrationSettingsDto } from './dto/request/update-registration-settings.dto';
import { InstanceSettingsResponseDto } from './dto/response/instance-settings-response.dto';
import {
  UpdateMailSettingsResponseDto,
  type MailTestStatus,
} from './dto/response/update-mail-settings-response.dto';
import { buildSettingsResponse } from './lib/build-settings-response';
import { isSensitiveMailChange, isSensitiveOAuthChange } from './lib/is-sensitive-change';
import { mergeMailSettings } from './lib/merge-mail-settings';
import { mergeOAuthSettings } from './lib/merge-oauth-settings';
import { sendTestMail } from './lib/send-test-mail';
import { mailRowPatch, oauthRowPatch } from './lib/to-row-patch';
import { validateMailSettings, validateOAuthSettings } from './lib/validate-mail-settings';
import { OAuthProviderPipe } from './pipes/oauth-provider.pipe';

const NOT_CONFIGURED = 'NOT_CONFIGURED';

/**
 * Self-hosted instance settings. Secrets are write-only: they are accepted here and never
 * returned, logged or put in an audit trail; the response carries only their `secretState`.
 * Credential changes also need the administrator's own password (when the account has one).
 */
@ApiTags(SWAGGER_TAGS.INSTANCE)
@ApiAuth()
@Auth(EnumUserRole.ADMIN)
@UseGuards(SelfHostedOnlyGuard)
@Controller('instance/settings')
export class InstanceSettingsController {
  private readonly logger = new Logger(InstanceSettingsController.name);

  constructor(
    private readonly settingsService: InstanceSettingsService,
    private readonly settingsProvider: InstanceSettingsProvider,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get()
  @Throttle(INSTANCE_SETTINGS_READ_THROTTLE)
  @ApiOperation({
    summary: 'Get the instance settings',
    description:
      'Mail, sign-in providers and registration. Secrets are never returned, only whether each one is stored (`secretState`). Administrators only; not available on the cloud.',
  })
  @ApiOkResponse({ type: InstanceSettingsResponseDto })
  @ApiForbiddenResponse({ description: 'Caller is not an instance administrator.' })
  async getSettings() {
    const { row, current } = await this.loadCurrent();
    return this.respond(current, row.updatedAt);
  }

  @Patch('mail')
  @Throttle(INSTANCE_SETTINGS_THROTTLE)
  @ApiOperation({
    summary: 'Update the mail settings',
    description:
      'Partial update. Changing `smtp.host`, `smtp.user`, `smtp.password`, `smtp.secure`, `smtp.requireTls` or `resendApiKey` needs `currentPassword` (administrators that have a password). The SMTP host must not resolve to loopback, unspecified or link-local addresses; a self-hosted relay has to live on a private (RFC1918) or Docker network address. Secrets (`smtp.password`, `resendApiKey`): omit to keep, a string to replace, `null` to clear; an empty string is a 400. Unless the driver is `log`, a test email is sent to the caller with the resulting settings first, and the settings are saved only if it arrives (422 otherwise) or `force` is set.',
  })
  @ApiOkResponse({ type: UpdateMailSettingsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid body, or the resulting settings are incomplete.' })
  @ApiForbiddenResponse({ description: 'Not an administrator, or `currentPassword` is missing or wrong.' })
  @ApiUnprocessableEntityResponse({
    description:
      'The test email failed; nothing was saved. Body: `{ code, message }` with a short code such as `EAUTH`, `ECONNREFUSED`, `ETIMEDOUT` or `EHOSTBLOCKED`.',
  })
  async updateMail(@CurrentUser() user: UserOrm, @Body() dto: UpdateMailSettingsDto) {
    const { current, keyring } = await this.loadCurrent();
    const merged = mergeMailSettings(current.mail, dto);
    this.assertComplete(validateMailSettings(merged));
    if (isSensitiveMailChange(current.mail, dto)) {
      await this.confirmPassword(user, dto.currentPassword);
    }

    // The candidate transport is built from the merged values, so the test proves exactly what
    // would be saved. A broken mail setup locks 2FA users out, hence test-then-save.
    const candidate = buildMail(merged);
    let test: { status: MailTestStatus; code: string | null } = { status: 'skipped', code: null };
    if (candidate.driver !== 'log') {
      const failure = await sendTestMail(candidate, user.email);
      if (failure === null) {
        test = { status: 'sent', code: null };
      } else {
        // `force` overrides a failing relay, never the host guard.
        if (!dto.force || failure === SMTP_HOST_BLOCKED) this.mailTestFailed(failure);
        test = { status: 'failed', code: failure };
      }
    }

    const settings = await this.save(mailRowPatch(dto, keyring), user, 'mail');
    return toDto(UpdateMailSettingsResponseDto, { settings, test });
  }

  @Post('mail/test')
  @Throttle(MAIL_TEST_THROTTLE)
  @ApiOperation({
    summary: 'Send a test email',
    description:
      'Sends a test message with the stored mail settings to the calling administrator’s own address (there is no recipient field).',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  @ApiUnprocessableEntityResponse({
    description:
      'Not configured (`NOT_CONFIGURED`) or the send failed. Body: `{ code, message }`; the code is short (`EAUTH`, `ECONNREFUSED`, `ETIMEDOUT`, `EHOSTBLOCKED`) and never a library message.',
  })
  async testMail(@CurrentUser() user: UserOrm) {
    const { current } = await this.loadCurrent();
    if (!isMailConfigured(current.mail)) this.mailTestFailed(NOT_CONFIGURED);

    const failure = await sendTestMail(current.mail, user.email);
    if (failure !== null) this.mailTestFailed(failure);
    return { success: true };
  }

  @Patch('oauth/:provider')
  @Throttle(INSTANCE_SETTINGS_THROTTLE)
  @ApiParam({ name: 'provider', enum: ['google', 'github'] })
  @ApiOperation({
    summary: 'Update a sign-in provider',
    description:
      'Partial update of Google or GitHub sign-in. `clientSecret`: omit to keep, a string to replace, `null` to clear; an empty string is a 400. Takes effect without a restart.',
  })
  @ApiOkResponse({ type: InstanceSettingsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid body, or enabling without a client id and secret.' })
  @ApiForbiddenResponse({ description: 'Not an administrator, or `currentPassword` is missing or wrong.' })
  @ApiNotFoundResponse({ description: 'Unknown provider, or the cloud.' })
  async updateOAuth(
    @Param('provider', OAuthProviderPipe) provider: OAuthProviderName,
    @CurrentUser() user: UserOrm,
    @Body() dto: UpdateOAuthSettingsDto
  ) {
    const { current, keyring } = await this.loadCurrent();
    const merged = mergeOAuthSettings(current.oauth[provider], dto);
    this.assertComplete(validateOAuthSettings(merged));
    if (isSensitiveOAuthChange(current.oauth[provider], dto)) {
      await this.confirmPassword(user, dto.currentPassword);
    }

    return this.save(oauthRowPatch(provider, dto, keyring), user, `oauth.${provider}`);
  }

  @Patch('registration')
  @Throttle(INSTANCE_SETTINGS_THROTTLE)
  @ApiOperation({
    summary: 'Open or close registration',
    description: 'Whether anyone may create an account on this instance.',
  })
  @ApiOkResponse({ type: InstanceSettingsResponseDto })
  async updateRegistration(
    @CurrentUser() user: UserOrm,
    @Body() dto: UpdateRegistrationSettingsDto
  ) {
    return this.save({ registrationOpen: dto.registrationOpen }, user, 'registration');
  }

  /** Fresh from the database, not the in-process snapshot, which may be up to a refresh behind. */
  private async loadCurrent() {
    const row = await this.settingsService.ensureRow();
    const keyring = getSettingsKeyring(this.configService);
    return { row, keyring, current: snapshotFromRow(row, keyring) };
  }

  private respond(snapshot: InstanceSettingsSnapshot, updatedAt: Date | null) {
    return toDto(
      InstanceSettingsResponseDto,
      buildSettingsResponse(
        snapshot,
        updatedAt,
        this.configService.getOrThrow<string>('app.frontendUrl')
      )
    );
  }

  /** Writes, applies here at once (other replicas follow within a refresh) and tells the listeners. */
  private async save(patch: InstanceSettingsPatch, user: UserOrm, section: string) {
    await this.settingsService.update(patch, user.id);
    await this.settingsProvider.refresh();

    const event: InstanceSettingsChangedEvent = {
      fingerprint: fingerprintSnapshot(this.settingsProvider.snapshot()),
    };
    await this.eventEmitter.emitAsync(INSTANCE_SETTINGS_CHANGED_EVENT, event);

    // The audit trail: who and what changed, never the values.
    this.logger.log(`instance settings changed: ${section}, user ${user.id}`);

    const { row, current } = await this.loadCurrent();
    return this.respond(current, row.updatedAt);
  }

  private assertComplete(problems: string[]): void {
    if (problems.length > 0) throw new BadRequestException(problems);
  }

  /** Same bar as signing in: wrong and missing look alike, and it is not a 401 (the session is fine). */
  private async confirmPassword(user: UserOrm, supplied: string | undefined): Promise<void> {
    const account = await this.usersService.findAuthByEmail(user.email);
    // Fail closed if the lookup does not land on the caller.
    if (!account || account.id !== user.id) throw this.passwordRejected();
    // An account without a password (OAuth sign-in) has nothing to confirm.
    if (!account.passwordHash) return;

    if (!supplied || !(await verifyPassword(supplied, account.passwordHash))) {
      throw this.passwordRejected();
    }
  }

  private passwordRejected(): ForbiddenException {
    return new ForbiddenException('Password confirmation failed');
  }

  private mailTestFailed(code: string): never {
    throw new HttpException(
      { code, message: 'The test email could not be sent' },
      HttpStatus.UNPROCESSABLE_ENTITY
    );
  }
}
