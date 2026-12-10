import { UnprocessableEntityException } from '@nestjs/common';
import { ProviderHttpError } from '../../core/lib/safe-http';

export const describeProviderFailure = (error: unknown, displayName: string): string => {
  if (error instanceof ProviderHttpError && error.status) {
    if (error.status === 401 || error.status === 403) {
      return `${displayName} rejected the credentials`;
    }
    if (error.status === 404) {
      return `${displayName} could not find this, or the connection cannot see it`;
    }
    return `${displayName} request failed (HTTP ${error.status})`;
  }
  return `Could not reach ${displayName}`;
};

export const toUnprocessable = (error: unknown, displayName: string): never => {
  throw new UnprocessableEntityException(describeProviderFailure(error, displayName));
};
