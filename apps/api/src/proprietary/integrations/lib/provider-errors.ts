// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { HttpStatus, UnprocessableEntityException } from '@nestjs/common';
import { getProviderStatus } from '../../../core/lib/safe-http';

export const describeProviderFailure = (error: unknown, displayName: string): string => {
  const status = getProviderStatus(error);
  if (status) {
    if (status === HttpStatus.UNAUTHORIZED || status === HttpStatus.FORBIDDEN) {
      return `${displayName} rejected the credentials`;
    }
    if (status === HttpStatus.NOT_FOUND) {
      return `${displayName} could not find this, or the connection cannot see it`;
    }
    return `${displayName} request failed (HTTP ${status})`;
  }
  return `Could not reach ${displayName}`;
};

export const toUnprocessable = (error: unknown, displayName: string): never => {
  throw new UnprocessableEntityException(describeProviderFailure(error, displayName));
};
