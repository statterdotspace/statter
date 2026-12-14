import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DeploymentMode, LicenseFeature, toDto } from '@statter/utils';
import { getSelfHostedTier } from '../billing/helpers/get-effective-plan';
import { hasFeature } from '../billing/helpers/has-feature';
import { getEditionState } from '../core/lib/edition-state';
import { isRegistrationOpen } from '../auth/lib/registration-policy';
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
    const isConfigured = (provider: 'google' | 'github' | 'gitlab') =>
      !!this.configService.get<string>(`oauth.${provider}.clientId`);

    const isCloud = mode === 'cloud';
    const userCount = isCloud ? null : await this.usersService.countAll();

    return toDto(InstanceConfigResponseDto, {
      deploymentMode: mode,
      edition: isCloud ? 'cloud' : getEditionState().edition,
      oauthProviders: {
        google: isConfigured('google'),
        github: isConfigured('github'),
        gitlab: isConfigured('gitlab'),
      },
      // Cloud links keep using the web's NEXT_PUBLIC_STATUS_URL: the config default is a localhost URL.
      statusPageBaseUrl: isCloud
        ? null
        : this.configService.get<string>('statusPage.publicBaseUrl') || null,
      registrationOpen:
        isCloud ||
        isRegistrationOpen({
          isCloud: false,
          openByConfig: !!this.configService.get<boolean>('deployment.registrationOpen'),
          userCount: userCount ?? 0,
        }),
      needsBootstrap: userCount === 0,
      mailConfigured: isMailConfigured(this.configService),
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
