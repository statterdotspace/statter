import { Injectable, NotFoundException, PipeTransform } from '@nestjs/common';
import type { OAuthProviderName } from '../../core/modules/instance-settings/instance-settings.types';

export const OAUTH_PROVIDERS: readonly OAuthProviderName[] = ['google', 'github'];

/** Allow-list for `:provider`: anything else is an unknown route, not a validation error. */
@Injectable()
export class OAuthProviderPipe implements PipeTransform<string, OAuthProviderName> {
  transform(value: string): OAuthProviderName {
    const provider = OAUTH_PROVIDERS.find((name) => name === value);
    if (!provider) throw new NotFoundException();
    return provider;
  }
}
