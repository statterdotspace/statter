import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DeploymentMode, LicenseFeature, toDto } from '@statter/utils';
import { getSelfHostedTier } from '../billing/helpers/get-effective-plan';
import { hasFeature } from '../billing/helpers/has-feature';
import { getEditionState } from '../core/lib/edition-state';
import { isRegistrationOpen } from '../auth/lib/registration-policy';
import { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import { isMailConfigured } from '../core/modules/mailer/is-mail-configured';
import { StorageService } from '../core/modules/storage/storage.service';
import { UsersService } from '../users/users.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { InstanceConfigResponseDto } from './dto/response/instance-config-response.dto';

@ApiTags(SWAGGER_TAGS.INSTANCE)
@Controller('config')
export class InstanceController {
  constructor(
    private readonly configService: ConfigService,
    private readonly settings: InstanceSettingsProvider,
    private readonly usersService: UsersService,
    private readonly storageService: StorageService
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get instance config',
    description:
      'Public, non-sensitive description of this instance: deployment mode, edition and which sign-in providers are available.',
  })
  @ApiOkResponse({ type: InstanceConfigResponseDto })
  async getConfig() {
    const mode = this.configService.getOrThrow<DeploymentMode>('deployment.mode');
    const settings = this.settings.snapshot();

    const isCloud = mode === 'cloud';
    const userCount = isCloud ? null : await this.usersService.countAll();

    return toDto(InstanceConfigResponseDto, {
      deploymentMode: mode,
      edition: isCloud ? 'cloud' : getEditionState().edition,
      oauthProviders: {
        google: settings.oauth.google.enabled,
        github: settings.oauth.github.enabled,
        // GitLab is not wired in yet; it still follows the environment.
        gitlab: !!this.configService.get<string>('oauth.gitlab.clientId'),
      },
      // Cloud links keep using the web's NEXT_PUBLIC_STATUS_URL: the config default is a localhost URL.
      statusPageBaseUrl: isCloud
        ? null
        : this.configService.get<string>('statusPage.publicBaseUrl') || null,
      registrationOpen:
        isCloud ||
        isRegistrationOpen({
          isCloud: false,
          openByConfig: settings.registrationOpen,
          userCount: userCount ?? 0,
        }),
      needsBootstrap: userCount === 0,
      mailConfigured: isMailConfigured(settings.mail),
      uploadsEnabled: this.storageService.isEnabled,
      features: this.getFeatures(isCloud),
    });
  }

  private getFeatures(isCloud: boolean): Record<string, boolean> {
    const tier = getSelfHostedTier();
    return Object.fromEntries(
      Object.values(LicenseFeature).map((feature) => [
        feature,
        !isCloud && hasFeature(tier, feature),
      ])
    );
  }
}
