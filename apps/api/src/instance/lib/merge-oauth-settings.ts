import type { OAuthProviderSettings } from '../../core/modules/instance-settings/instance-settings.types';
import type { OAuthValues } from '../../core/modules/instance-settings/lib/settings-snapshot';
import type { UpdateOAuthSettingsDto } from '../dto/request/update-oauth-settings.dto';
import { mergeNullable, mergeSecret, secretStateAfter } from './merge-fields';

export const mergeOAuthSettings = (
  current: OAuthProviderSettings,
  patch: UpdateOAuthSettingsDto
): OAuthValues => ({
  enabled: patch.enabled ?? current.enabled,
  clientId: patch.clientId ?? current.clientId,
  clientSecret: mergeSecret(patch.clientSecret, current.clientSecret),
  redirectUri: mergeNullable(patch.redirectUri, current.redirectUri),
  secretState: secretStateAfter(patch.clientSecret, current.secretState.clientSecret),
});
