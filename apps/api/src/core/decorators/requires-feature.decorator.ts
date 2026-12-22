import { SetMetadata } from '@nestjs/common';
import { LicenseFeature } from '@statter/utils';

export const REQUIRED_FEATURE_METADATA_KEY = 'requiredFeature';

export const RequiresFeature = (feature: LicenseFeature) =>
  SetMetadata(REQUIRED_FEATURE_METADATA_KEY, feature);
