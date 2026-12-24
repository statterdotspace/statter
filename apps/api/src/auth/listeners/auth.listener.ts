import { Injectable } from '@nestjs/common';
import { isSelfHosted } from '@statter/utils';
import { OnEvent } from '@nestjs/event-emitter';
import { InstanceSettingsProvider } from '../../core/modules/instance-settings/instance-settings.provider';
import { MailerService } from '../../core/modules/mailer/mailer.service';
import { isMailConfigured } from '../../core/modules/mailer/is-mail-configured';
import { VerificationType } from '../constants/verification.constants';
import { buildVerificationEmail } from '../helpers/verification-email';
import { VerificationCodeService } from '../services/verification-code.service';
import { VerificationCodeTriggerEvent } from '../events/verification-code-trigger-event.type';
import { REGISTRATION_VERIFICATION_REQUIRED_EVENT } from '../events/registration-verification-required.event';
import { LOGIN_TWO_FACTOR_VERIFICATION_REQUIRED_EVENT } from '../events/login-two-factor-verification-required.event';
import { LICENSE_VERIFICATION_REQUIRED_EVENT } from '../events/license-verification-required.event';

@Injectable()
export class AuthListener {
  constructor(
    private readonly verificationCodeService: VerificationCodeService,
    private readonly mailerService: MailerService,
    private readonly settings: InstanceSettingsProvider
  ) {}

  @OnEvent(REGISTRATION_VERIFICATION_REQUIRED_EVENT)
  @OnEvent(LOGIN_TWO_FACTOR_VERIFICATION_REQUIRED_EVENT)
  @OnEvent(LICENSE_VERIFICATION_REQUIRED_EVENT)
  async handle(event: VerificationCodeTriggerEvent): Promise<void> {
    const showToOwner =
      event.type === VerificationType.EMAIL &&
      isSelfHosted() &&
      !isMailConfigured(this.settings.snapshot().mail);

    const code = await this.verificationCodeService.create(event.identifier, event.type, {
      showToOwner,
    });
    if (showToOwner) return;

    const emailPayload = buildVerificationEmail(code, event.type);

    await this.mailerService.send({
      to: event.identifier,
      subject: emailPayload.subject,
      text: emailPayload.text,
      html: emailPayload.html,
    });
  }
}
