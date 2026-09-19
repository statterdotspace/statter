import { SetMetadata } from '@nestjs/common';
import { StatusPageCapabilities } from '../../billing/types';
import { STATUS_PAGE_CAPABILITY_METADATA_KEY } from '../constants/metadata.constants';

/** Boolean capabilities a route can gate on. Numeric limits are checked inline. */
export type BooleanStatusPageCapability = {
  [K in keyof StatusPageCapabilities]: StatusPageCapabilities[K] extends boolean ? K : never;
}[keyof StatusPageCapabilities];

/**
 * Declares that a route may only run when the workspace's plan includes the
 * given status page capability. Read by `StatusPageCapabilityGuard` (dashboard
 * routes) and `PublicStatusPageCapabilityGuard` (public routes).
 */
export const RequiresStatusPageCapability = (capability: BooleanStatusPageCapability) =>
  SetMetadata(STATUS_PAGE_CAPABILITY_METADATA_KEY, capability);
